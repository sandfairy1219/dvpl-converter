const lz4 = require('lz4');
const crc32 = require('crc-32');
const fs = require('fs');
const path = require('path');

/**
 * DVPL File Format Specification:
 * - Stream of byte data (compressed or uncompressed)
 * - Last 20 bytes footer format:
 *   - UINT32LE: input size in bytes
 *   - UINT32LE: compressed block size in bytes
 *   - UINT32LE: compressed block CRC32
 *   - UINT32LE: compression type (0=none, 1=LZ4, 2=LZ4_HC)
 *   - 32-bit Magic Number: "DVPL" in UTF-8, big-endian
 */

const COMPRESSION_TYPES = {
    NONE: 0,
    LZ4: 1,
    LZ4_HC: 2,
    RFC1951: 3
};

const DVPL_MAGIC = Buffer.from('DVPL', 'utf8');
const FOOTER_SIZE = 20;
const METADATA_SIZE = 16;
const MAGIC_SIZE = 4;

/**
 * Decrypt (decompress) a DVPL file
 * @param {string} inputPath - Path to the DVPL file
 * @param {string} outputPath - Path for the output file
 * @returns {Promise<Object>} Result with success status and message
 */
async function decryptDVPL(inputPath, outputPath) {
    try {
        const fileBuffer = fs.readFileSync(inputPath);
        const fileSize = fileBuffer.length;

        if (fileSize < FOOTER_SIZE) {
            throw new Error('File too small to be a valid DVPL file');
        }

        // Read the last 20 bytes (footer)
        const footer = fileBuffer.slice(fileSize - FOOTER_SIZE);

        // Parse footer metadata
        const inputSize = footer.readUInt32LE(0);
        const compressedSize = footer.readUInt32LE(4);
        const storedCRC32 = footer.readInt32LE(8);
        const compressionType = footer.readUInt32LE(12);
        const magic = footer.slice(16, 20);

        // Verify magic number
        if (!magic.equals(DVPL_MAGIC)) {
            throw new Error('Invalid DVPL file: magic number mismatch');
        }

        // Extract the compressed data (everything except the footer)
        const compressedData = fileBuffer.slice(0, fileSize - FOOTER_SIZE);

        // Verify CRC32
        const calculatedCRC32 = crc32.buf(compressedData);
        if (calculatedCRC32 !== storedCRC32) {
            console.warn('Warning: CRC32 checksum mismatch');
        }

        let decompressedData;

        // Decompress based on compression type
        switch (compressionType) {
            case COMPRESSION_TYPES.NONE:
                decompressedData = compressedData;
                break;

            case COMPRESSION_TYPES.LZ4:
            case COMPRESSION_TYPES.LZ4_HC:
                const outputBuffer = Buffer.alloc(inputSize);
                const uncompressedSize = lz4.decodeBlock(compressedData, outputBuffer);

                if (uncompressedSize !== inputSize) {
                    throw new Error(`Decompression size mismatch: expected ${inputSize}, got ${uncompressedSize}`);
                }

                decompressedData = outputBuffer;
                break;

            case COMPRESSION_TYPES.RFC1951:
                throw new Error('RFC1951 compression is not supported');

            default:
                throw new Error(`Unknown compression type: ${compressionType}`);
        }

        // Write the decompressed data
        fs.writeFileSync(outputPath, decompressedData);

        return {
            success: true,
            message: `Successfully decrypted ${path.basename(inputPath)} to ${path.basename(outputPath)}`,
            metadata: {
                inputSize,
                compressedSize,
                compressionType: Object.keys(COMPRESSION_TYPES).find(key => COMPRESSION_TYPES[key] === compressionType),
                crc32Match: calculatedCRC32 === storedCRC32
            }
        };
    } catch (error) {
        return {
            success: false,
            message: `Failed to decrypt ${path.basename(inputPath)}: ${error.message}`,
            error: error.message
        };
    }
}

/**
 * Encrypt (compress) a file to DVPL format
 * @param {string} inputPath - Path to the input file
 * @param {string} outputPath - Path for the output DVPL file
 * @param {number} compressionType - Compression type (default: LZ4_HC)
 * @returns {Promise<Object>} Result with success status and message
 */
async function encryptDVPL(inputPath, outputPath, compressionType = COMPRESSION_TYPES.LZ4_HC) {
    try {
        const inputData = fs.readFileSync(inputPath);
        const inputSize = inputData.length;

        let compressedData;
        let actualCompressionType = compressionType;

        // Compress based on type
        switch (compressionType) {
            case COMPRESSION_TYPES.NONE:
                compressedData = inputData;
                break;

            case COMPRESSION_TYPES.LZ4:
            case COMPRESSION_TYPES.LZ4_HC:
                const maxCompressedSize = lz4.encodeBound(inputSize);
                const compressedBuffer = Buffer.alloc(maxCompressedSize);

                const compressedSize = lz4.encodeBlock(inputData, compressedBuffer);
                compressedData = compressedBuffer.slice(0, compressedSize);
                break;

            case COMPRESSION_TYPES.RFC1951:
                throw new Error('RFC1951 compression is not supported');

            default:
                throw new Error(`Unknown compression type: ${compressionType}`);
        }

        // Calculate CRC32
        const crc32Value = crc32.buf(compressedData);

        // Create footer
        const footer = Buffer.alloc(FOOTER_SIZE);
        footer.writeUInt32LE(inputSize, 0);                    // Input size
        footer.writeUInt32LE(compressedData.length, 4);        // Compressed size
        footer.writeInt32LE(crc32Value, 8);                    // CRC32
        footer.writeUInt32LE(actualCompressionType, 12);       // Compression type
        DVPL_MAGIC.copy(footer, 16);                           // Magic number "DVPL"

        // Combine compressed data and footer
        const dvplFile = Buffer.concat([compressedData, footer]);

        // Write the DVPL file
        fs.writeFileSync(outputPath, dvplFile);

        return {
            success: true,
            message: `Successfully encrypted ${path.basename(inputPath)} to ${path.basename(outputPath)}`,
            metadata: {
                originalSize: inputSize,
                compressedSize: compressedData.length,
                compressionType: Object.keys(COMPRESSION_TYPES).find(key => COMPRESSION_TYPES[key] === actualCompressionType),
                compressionRatio: ((1 - compressedData.length / inputSize) * 100).toFixed(2) + '%'
            }
        };
    } catch (error) {
        return {
            success: false,
            message: `Failed to encrypt ${path.basename(inputPath)}: ${error.message}`,
            error: error.message
        };
    }
}

/**
 * Process multiple files
 * @param {Array<string>} inputPaths - Array of input file paths
 * @param {string} outputDir - Output directory
 * @param {string} mode - 'decrypt' or 'encrypt'
 * @returns {Promise<Array>} Array of results
 */
async function processBatch(inputPaths, outputDir, mode) {
    const results = [];

    for (const inputPath of inputPaths) {
        const fileName = path.basename(inputPath);
        let outputPath;

        if (mode === 'decrypt') {
            // Remove .dvpl extension
            const nameWithoutDvpl = fileName.endsWith('.dvpl')
                ? fileName.slice(0, -5)
                : fileName;
            outputPath = path.join(outputDir, nameWithoutDvpl);

            const result = await decryptDVPL(inputPath, outputPath);
            results.push(result);
        } else if (mode === 'encrypt') {
            // Add .dvpl extension
            outputPath = path.join(outputDir, fileName + '.dvpl');

            const result = await encryptDVPL(inputPath, outputPath);
            results.push(result);
        }
    }

    return results;
}

module.exports = {
    decryptDVPL,
    encryptDVPL,
    processBatch,
    COMPRESSION_TYPES
};
