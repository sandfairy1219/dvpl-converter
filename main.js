const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { decryptDVPL, encryptDVPL, processBatch } = require('./src/dvpl-core');

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 900,
        height: 700,
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        backgroundColor: '#1e1e2e',
        autoHideMenuBar: true
    });

    mainWindow.loadFile('src/index.html');

    // Open DevTools in development mode
    if (process.argv.includes('--dev')) {
        mainWindow.webContents.openDevTools();
    }
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// IPC Handlers

// Select files dialog
ipcMain.handle('select-files', async (event, options) => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile', 'multiSelections'],
        filters: options.filters || [
            { name: 'All Files', extensions: ['*'] }
        ]
    });

    return result.filePaths;
});

// Select output directory
ipcMain.handle('select-output-dir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory', 'createDirectory']
    });

    return result.filePaths[0];
});

// Decrypt files
ipcMain.handle('decrypt-files', async (event, filePaths, outputDir) => {
    try {
        const results = [];

        for (const filePath of filePaths) {
            const fileName = path.basename(filePath);
            const nameWithoutDvpl = fileName.endsWith('.dvpl')
                ? fileName.slice(0, -5)
                : fileName + '.decrypted';

            const outputPath = outputDir
                ? path.join(outputDir, nameWithoutDvpl)
                : path.join(path.dirname(filePath), nameWithoutDvpl);

            const result = await decryptDVPL(filePath, outputPath);
            results.push(result);
        }

        return {
            success: true,
            results
        };
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
});

// Encrypt files
ipcMain.handle('encrypt-files', async (event, filePaths, outputDir, compressionType) => {
    try {
        const results = [];

        for (const filePath of filePaths) {
            const fileName = path.basename(filePath);
            const outputPath = outputDir
                ? path.join(outputDir, fileName + '.dvpl')
                : path.join(path.dirname(filePath), fileName + '.dvpl');

            const result = await encryptDVPL(filePath, outputPath, compressionType);
            results.push(result);
        }

        return {
            success: true,
            results
        };
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
});

// Check if path exists
ipcMain.handle('path-exists', async (event, filePath) => {
    return fs.existsSync(filePath);
});

// Get file info
ipcMain.handle('get-file-info', async (event, filePath) => {
    try {
        const stats = fs.statSync(filePath);
        return {
            name: path.basename(filePath),
            size: stats.size,
            extension: path.extname(filePath),
            directory: path.dirname(filePath)
        };
    } catch (error) {
        return null;
    }
});
