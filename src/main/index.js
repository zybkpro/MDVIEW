import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join, basename, extname, relative, sep } from 'node:path'
import { promises as fs } from 'node:fs'

const IGNORED_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'out', 'vendor',
  'coverage', '.workbuddy', '.idea', '.vscode', '.next', '.nuxt', '__pycache__'
])
const MD_EXTENSIONS = new Set(['.md', '.markdown'])
const MAX_DEPTH = 10
const MAX_FILES = 5000

let configPath = ''
let config = {}
let mainWindow = null

function defaultConfig() {
  return {
    folders: [],
    theme: 'dark',
    splitter: 286,
    fontSize: 13,
    windowBounds: null
  }
}

async function loadConfig() {
  configPath = join(app.getPath('userData'), 'config.json')
  try {
    const text = await fs.readFile(configPath, 'utf8')
    config = { ...defaultConfig(), ...JSON.parse(text) }
  } catch {
    config = defaultConfig()
  }
}

async function saveConfig() {
  try {
    await fs.mkdir(app.getPath('userData'), { recursive: true })
    await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf8')
  } catch (error) {
    console.error('保存配置失败:', error)
  }
}

async function walk(dir, depth, files, state) {
  if (depth > MAX_DEPTH || state.count >= MAX_FILES) return
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (state.count >= MAX_FILES) {
      state.truncated = true
      return
    }
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
      await walk(full, depth + 1, files, state)
    } else if (entry.isFile() && MD_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
      try {
        const stat = await fs.stat(full)
        files.push({
          name: entry.name,
          path: full,
          size: stat.size,
          mtime: stat.mtimeMs
        })
        state.count += 1
      } catch {
        // 单个文件读取失败时跳过
      }
    }
  }
}

function sortNodes(node) {
  if (!node.children) return
  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
  })
  node.children.forEach(sortNodes)
  if (node.type === 'dir') {
    node.count = node.children.reduce(
      (sum, child) => sum + (child.type === 'file' ? 1 : (child.count || 0)),
      0
    )
  }
}

function buildTree(rootPath, files, truncated) {
  const root = { name: basename(rootPath) || rootPath, path: rootPath, type: 'dir', children: [] }
  const map = new Map([[rootPath, root]])
  for (const file of files) {
    const parts = relative(rootPath, file.path).split(sep)
    let current = root
    let currentPath = rootPath
    for (let i = 0; i < parts.length - 1; i += 1) {
      currentPath = join(currentPath, parts[i])
      let dir = map.get(currentPath)
      if (!dir) {
        dir = { name: parts[i], path: currentPath, type: 'dir', children: [] }
        current.children.push(dir)
        map.set(currentPath, dir)
      }
      current = dir
    }
    current.children.push({ ...file, type: 'file' })
  }
  sortNodes(root)
  root.truncated = truncated
  return root
}

async function scanFolders(paths) {
  const trees = []
  let truncated = false
  for (const rootPath of paths) {
    const files = []
    const state = { count: 0, truncated: false }
    await walk(rootPath, 0, files, state)
    if (state.truncated) truncated = true
    trees.push(buildTree(rootPath, files, state.truncated))
  }
  return { trees, truncated }
}

function registerIpc() {
  ipcMain.handle('dialog:pick-folders', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择项目文件夹',
      properties: ['openDirectory', 'multiSelections']
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('fs:scan-folders', async (_event, paths) => scanFolders(paths))

  ipcMain.handle('fs:read-file', async (_event, filePath) => {
    const stat = await fs.stat(filePath)
    if (stat.size > 2 * 1024 * 1024) {
      throw new Error('文件超过 2MB，已跳过预览')
    }
    return fs.readFile(filePath, 'utf8')
  })

  ipcMain.handle('app:get-config', () => config)

  ipcMain.handle('app:set-config', async (_event, patch) => {
    config = { ...config, ...patch }
    await saveConfig()
    return config
  })

  ipcMain.handle('shell:open-folder', async (_event, dirPath) => {
    const result = await shell.openPath(dirPath)
    if (result) throw new Error(result)
  })

  ipcMain.handle('shell:show-item', async (_event, targetPath) => {
    await shell.showItemInFolder(targetPath)
  })

  ipcMain.handle('shell:open-external', async (_event, url) => {
    if (!/^(https?:\/\/|mailto:|file:\/\/)/i.test(url)) return
    await shell.openExternal(url)
  })

  ipcMain.handle('win:minimize', () => mainWindow?.minimize())
  ipcMain.handle('win:toggle-maximize', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
    return mainWindow.isMaximized()
  })
  ipcMain.handle('win:close', () => mainWindow?.close())
}

function createWindow() {
  const bounds = config.windowBounds
  mainWindow = new BrowserWindow({
    width: bounds?.width || 1200,
    height: bounds?.height || 780,
    x: bounds?.x,
    y: bounds?.y,
    minWidth: 760,
    minHeight: 520,
    frame: false,
    backgroundColor: '#14171e',
    show: false,
    icon: join(__dirname, '../../build/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (bounds?.maximized) mainWindow.maximize()
  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.on('close', () => {
    const maximized = mainWindow.isMaximized()
    if (!maximized) config.windowBounds = mainWindow.getBounds()
    else config.windowBounds = { ...(config.windowBounds || {}), maximized: true }
    saveConfig()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  await loadConfig()
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
