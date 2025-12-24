// State management
let selectedFiles = [];
let currentMode = 'decrypt'; // 'decrypt' or 'encrypt'
let outputDirectory = null;

// DOM Elements
const dropZone = document.getElementById('dropZone');
const fileTypes = document.getElementById('fileTypes');
const selectedFilesSection = document.getElementById('selectedFiles');
const fileList = document.getElementById('fileList');
const fileCount = document.getElementById('fileCount');
const optionsSection = document.getElementById('options');
const actionsSection = document.getElementById('actions');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultsSection = document.getElementById('results');
const resultsList = document.getElementById('resultsList');
const outputDirInput = document.getElementById('outputDir');
const compressionOptions = document.getElementById('compressionOptions');
const compressionType = document.getElementById('compressionType');

// Mode toggle buttons
const modeButtons = document.querySelectorAll('.mode-btn');
modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        switchMode(mode);
    });
});

// Switch between decrypt and encrypt modes
function switchMode(mode) {
    currentMode = mode;

    // Update active button
    modeButtons.forEach(btn => {
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update UI based on mode
    if (mode === 'decrypt') {
        fileTypes.textContent = 'Supported: .dvpl files';
        compressionOptions.style.display = 'none';
    } else {
        fileTypes.textContent = 'Supported: .yaml, .xml, or any file';
        compressionOptions.style.display = 'block';
    }

    // Reset selections
    clearFiles();
}

// Drop zone click handler
dropZone.addEventListener('click', async () => {
    const filters = currentMode === 'decrypt'
        ? [{ name: 'DVPL Files', extensions: ['dvpl'] }, { name: 'All Files', extensions: ['*'] }]
        : [{ name: 'YAML Files', extensions: ['yaml', 'yml'] }, { name: 'XML Files', extensions: ['xml'] }, { name: 'All Files', extensions: ['*'] }];

    const files = await window.electronAPI.selectFiles({ filters });

    if (files && files.length > 0) {
        addFiles(files);
    }
});

// Drag and drop handlers
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');

    const files = Array.from(e.dataTransfer.files).map(f => f.path);
    addFiles(files);
});

// Add files to the selection
function addFiles(filePaths) {
    filePaths.forEach(filePath => {
        if (!selectedFiles.includes(filePath)) {
            selectedFiles.push(filePath);
        }
    });

    updateFileList();
    showSections();
}

// Update the file list UI
function updateFileList() {
    fileList.innerHTML = '';
    fileCount.textContent = selectedFiles.length;

    selectedFiles.forEach((filePath, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';

        // Get file name and size
        const fileName = filePath.split('\\').pop().split('/').pop();

        fileItem.innerHTML = `
      <svg class="file-icon" width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M13 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V9L13 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M13 2V9H20" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="file-info">
        <div class="file-name" title="${filePath}">${fileName}</div>
        <div class="file-size">${filePath}</div>
      </div>
      <button class="btn-remove" data-index="${index}">Remove</button>
    `;

        fileList.appendChild(fileItem);
    });

    // Add remove button handlers
    document.querySelectorAll('.btn-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            removeFile(index);
        });
    });
}

// Remove a file from selection
function removeFile(index) {
    selectedFiles.splice(index, 1);

    if (selectedFiles.length === 0) {
        hideSections();
    } else {
        updateFileList();
    }
}

// Clear all files
document.getElementById('btnClear').addEventListener('click', clearFiles);

function clearFiles() {
    selectedFiles = [];
    outputDirectory = null;
    outputDirInput.value = '';
    hideSections();
    hideResults();
}

// Show/hide sections
function showSections() {
    selectedFilesSection.style.display = 'block';
    optionsSection.style.display = 'block';
    actionsSection.style.display = 'flex';
}

function hideSections() {
    selectedFilesSection.style.display = 'none';
    optionsSection.style.display = 'none';
    actionsSection.style.display = 'none';
}

// Browse output directory
document.getElementById('btnBrowseOutput').addEventListener('click', async () => {
    const dir = await window.electronAPI.selectOutputDir();

    if (dir) {
        outputDirectory = dir;
        outputDirInput.value = dir;
    }
});

// Convert button
document.getElementById('btnConvert').addEventListener('click', startConversion);

async function startConversion() {
    if (selectedFiles.length === 0) return;

    // Hide other sections and show progress
    actionsSection.style.display = 'none';
    progressSection.style.display = 'block';
    hideResults();

    progressFill.style.width = '0%';
    progressText.textContent = 'Processing...';

    try {
        let results;

        if (currentMode === 'decrypt') {
            results = await window.electronAPI.decryptFiles(selectedFiles, outputDirectory);
        } else {
            const compType = parseInt(compressionType.value);
            results = await window.electronAPI.encryptFiles(selectedFiles, outputDirectory, compType);
        }

        // Animate progress
        let progress = 0;
        const interval = setInterval(() => {
            progress += 10;
            progressFill.style.width = progress + '%';

            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    showResults(results.results);
                }, 300);
            }
        }, 50);

    } catch (error) {
        progressText.textContent = 'Error: ' + error.message;
        console.error('Conversion error:', error);

        setTimeout(() => {
            progressSection.style.display = 'none';
            actionsSection.style.display = 'flex';
        }, 2000);
    }
}

// Show results
function showResults(results) {
    progressSection.style.display = 'none';
    resultsSection.style.display = 'block';
    resultsList.innerHTML = '';

    results.forEach(result => {
        const resultItem = document.createElement('div');
        resultItem.className = `result-item ${result.success ? 'success' : 'error'}`;

        let metadataHtml = '';
        if (result.success && result.metadata) {
            const meta = result.metadata;
            if (currentMode === 'decrypt') {
                metadataHtml = `
          <div class="result-metadata">
            Original size: ${formatBytes(meta.inputSize)} | 
            Compressed size: ${formatBytes(meta.compressedSize)} | 
            Compression: ${meta.compressionType} | 
            CRC32: ${meta.crc32Match ? '✓ Valid' : '✗ Invalid'}
          </div>
        `;
            } else {
                metadataHtml = `
          <div class="result-metadata">
            Original size: ${formatBytes(meta.originalSize)} | 
            Compressed size: ${formatBytes(meta.compressedSize)} | 
            Compression: ${meta.compressionType} | 
            Saved: ${meta.compressionRatio}
          </div>
        `;
            }
        }

        resultItem.innerHTML = `
      <div class="result-message">${result.message}</div>
      ${metadataHtml}
    `;

        resultsList.appendChild(resultItem);
    });
}

function hideResults() {
    resultsSection.style.display = 'none';
}

// New conversion button
document.getElementById('btnNewConversion').addEventListener('click', () => {
    hideResults();
    clearFiles();
    actionsSection.style.display = 'flex';
});

// Utility function to format bytes
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
