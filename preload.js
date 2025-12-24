const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    selectFiles: (options) => ipcRenderer.invoke('select-files', options),
    selectOutputDir: () => ipcRenderer.invoke('select-output-dir'),
    decryptFiles: (filePaths, outputDir) => ipcRenderer.invoke('decrypt-files', filePaths, outputDir),
    encryptFiles: (filePaths, outputDir, compressionType) => ipcRenderer.invoke('encrypt-files', filePaths, outputDir, compressionType),
    pathExists: (filePath) => ipcRenderer.invoke('path-exists', filePath),
    getFileInfo: (filePath) => ipcRenderer.invoke('get-file-info', filePath)
});
