import { contextBridge, ipcRenderer } from 'electron'

const call = (channel, ...args) => ipcRenderer.invoke(channel, ...args)

contextBridge.exposeInMainWorld('api', {
  pickFolders: () => call('dialog:pick-folders'),
  scanFolders: (paths) => call('fs:scan-folders', paths),
  readFile: (filePath) => call('fs:read-file', filePath),
  getConfig: () => call('app:get-config'),
  setConfig: (patch) => call('app:set-config', patch),
  openFolder: (dirPath) => call('shell:open-folder', dirPath),
  showItem: (targetPath) => call('shell:show-item', targetPath),
  openExternal: (url) => call('shell:open-external', url),
  minimize: () => call('win:minimize'),
  toggleMaximize: () => call('win:toggle-maximize'),
  close: () => call('win:close')
})
