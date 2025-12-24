# DVPL Converter

A modern desktop application built with Electron for encrypting and decrypting DVPL (Dava Packed) files.

## Features

- 🔓 **Decrypt DVPL files** to YAML, XML, or any format
- 🔒 **Encrypt files** to DVPL format with LZ4/LZ4_HC compression
- 🎨 **Modern GUI** with dark theme and smooth animations
- 📁 **Drag & Drop** support for easy file selection
- 📊 **Batch processing** - convert multiple files at once
- ✅ **CRC32 verification** for data integrity
- 🎯 **Compression options** - LZ4, LZ4_HC, or no compression

## Installation

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Setup

1. Clone or download this repository
2. Navigate to the project directory
3. Install dependencies:

```bash
npm install
```

## Usage

### Running the Application

Start the application in development mode:

```bash
npm start
```

Or with developer tools:

```bash
npm run dev
```

### Using the GUI

1. **Select Mode**: Choose between "Decrypt DVPL" or "Encrypt to DVPL"
2. **Add Files**: 
   - Click the drop zone to browse for files
   - Or drag and drop files directly onto the drop zone
3. **Configure Options**:
   - Choose output directory (optional - defaults to same location as input files)
   - For encryption: select compression type (LZ4_HC recommended)
4. **Convert**: Click "Start Conversion" button
5. **View Results**: See conversion results with metadata

## DVPL Format Specification

DVPL files follow this structure:

- **Data Block**: Compressed or uncompressed byte stream
- **Footer** (last 20 bytes):
  - Input size (UINT32LE)
  - Compressed block size (UINT32LE)
  - CRC32 checksum (UINT32LE)
  - Compression type (UINT32LE)
    - 0: No compression
    - 1: LZ4
    - 2: LZ4_HC (high compression)
    - 3: RFC1951 (not supported)
  - Magic number: "DVPL" (4 bytes, UTF-8, big-endian)

## Building

To build the application for distribution:

```bash
npm run build
```

This will create distributable packages in the `dist` folder.

## Technologies Used

- **Electron** - Desktop application framework
- **Node.js** - Runtime environment
- **lz4** - LZ4 compression/decompression
- **crc-32** - CRC32 checksum calculation

## License

MIT

## Credits

DVPL format based on the Dava Engine SmartDLC format used by Wargaming.net games.
