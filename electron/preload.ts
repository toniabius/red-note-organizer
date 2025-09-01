import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  selectImportFile: () => ipcRenderer.invoke('select-import-file'),
  selectExportFile: (defaultName: string) => ipcRenderer.invoke('select-export-file', defaultName),
  
  // App information
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  
  // Updates
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  onUpdateAvailable: (callback: (info: any) => void) => {
    ipcRenderer.on('update-available', (_, info) => callback(info));
  },
  onUpdateProgress: (callback: (progress: any) => void) => {
    ipcRenderer.on('update-progress', (_, progress) => callback(progress));
  },
  onUpdateDownloaded: (callback: (info: any) => void) => {
    ipcRenderer.on('update-downloaded', (_, info) => callback(info));
  },
  
  // Menu events
  onMenuImportPosts: (callback: () => void) => {
    ipcRenderer.on('menu-import-posts', callback);
  },
  onMenuExportData: (callback: () => void) => {
    ipcRenderer.on('menu-export-data', callback);
  },
  
  // Remove listeners
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  }
});

// Type definitions for the exposed API
declare global {
  interface Window {
    electronAPI: {
      selectImportFile: () => Promise<string>;
      selectExportFile: (defaultName: string) => Promise<string>;
      getAppVersion: () => Promise<string>;
      checkForUpdates: () => Promise<void>;
      onUpdateAvailable: (callback: (info: any) => void) => void;
      onUpdateProgress: (callback: (progress: any) => void) => void;
      onUpdateDownloaded: (callback: (info: any) => void) => void;
      onMenuImportPosts: (callback: () => void) => void;
      onMenuExportData: (callback: () => void) => void;
      removeAllListeners: (channel: string) => void;
    };
  }
}