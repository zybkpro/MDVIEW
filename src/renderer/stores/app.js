import { defineStore } from 'pinia'

const toPlain = (value) => JSON.parse(JSON.stringify(value))

export const useAppStore = defineStore('app', {
  state: () => ({
    folders: [],
    trees: [],
    selectedFile: null,
    content: '',
    theme: 'dark',
    splitter: 286,
    fontSize: 13,
    search: '',
    scanning: false,
    loading: false,
    error: '',
    truncated: false
  }),

  getters: {
    totalFiles: (state) => state.trees.reduce((sum, tree) => sum + (tree.count || 0), 0)
  },

  actions: {
    async init() {
      const config = await window.api.getConfig()
      this.folders = config.folders || []
      this.theme = config.theme || 'dark'
      this.splitter = config.splitter || 286
      this.fontSize = config.fontSize || 13
      if (this.folders.length) await this.scan()
    },

    async addFolders() {
      try {
        const picked = await window.api.pickFolders()
        const fresh = picked.filter((path) => !this.folders.includes(path))
        if (!fresh.length) return
        this.folders.push(...fresh)
        await window.api.setConfig({ folders: toPlain(this.folders) })
        await this.scan()
      } catch (error) {
        this.error = error.message || '添加文件夹失败'
      }
    },

    async removeFolder(path) {
      this.folders = this.folders.filter((item) => item !== path)
      await window.api.setConfig({ folders: toPlain(this.folders) })
      if (this.selectedFile && this.selectedFile.path.startsWith(path)) {
        this.selectedFile = null
        this.content = ''
      }
      await this.scan()
    },

    async scan() {
      if (!this.folders.length) {
        this.trees = []
        this.truncated = false
        return
      }
      this.scanning = true
      this.error = ''
      try {
        const result = await window.api.scanFolders(toPlain(this.folders))
        this.trees = result.trees
        this.truncated = result.truncated
      } catch (error) {
        this.error = error.message || '扫描失败'
      } finally {
        this.scanning = false
      }
    },

    async openFile(node) {
      this.selectedFile = node
      this.loading = true
      this.error = ''
      try {
        this.content = await window.api.readFile(node.path)
      } catch (error) {
        this.content = ''
        this.error = error.message || '读取文件失败'
      } finally {
        this.loading = false
      }
    },

    async setTheme(theme) {
      this.theme = theme
      await window.api.setConfig({ theme })
    },

    async setSplitter(width) {
      this.splitter = width
      await window.api.setConfig({ splitter: width })
    },

    async setFontSize(size) {
      this.fontSize = size
      await window.api.setConfig({ fontSize: size })
    },

    async openFolder(dirPath) {
      try {
        await window.api.openFolder(dirPath)
      } catch (error) {
        this.error = error.message || '打开文件夹失败'
      }
    }
  }
})
