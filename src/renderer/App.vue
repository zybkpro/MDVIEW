<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Plus, RefreshCw, Sun, Moon, Minus, Square, X, Search, ChevronsDownUp, ChevronsUpDown
} from 'lucide-vue-next'
import TreeNode from './components/TreeNode.vue'
import MarkdownView from './components/MarkdownView.vue'
import { useAppStore } from './stores/app'

const store = useAppStore()
const expanded = ref(new Set())
const searchInput = ref(null)

watch(() => store.trees, (trees) => {
  const next = new Set(expanded.value)
  trees.forEach((tree) => next.add(tree.path))
  expanded.value = next
}, { immediate: true })

function toggleNode(path) {
  const next = new Set(expanded.value)
  if (next.has(path)) next.delete(path)
  else next.add(path)
  expanded.value = next
}

function toggleAll() {
  if (expanded.value.size > 0) expanded.value = new Set()
  else {
    const next = new Set()
    const collect = (node) => {
      if (node.type !== 'dir') return
      next.add(node.path)
      node.children.forEach(collect)
    }
    store.trees.forEach(collect)
    expanded.value = next
  }
}

function startResize(event) {
  const startX = event.clientX
  const startWidth = store.splitter
  const move = (moveEvent) => {
    store.splitter = Math.min(520, Math.max(200, startWidth + moveEvent.clientX - startX))
  }
  const stop = () => {
    document.removeEventListener('mousemove', move)
    document.removeEventListener('mouseup', stop)
    store.setSplitter(store.splitter)
  }
  document.addEventListener('mousemove', move)
  document.addEventListener('mouseup', stop)
  event.preventDefault()
}

function minimizeWindow() { window.api.minimize() }
function toggleMaximizeWindow() { window.api.toggleMaximize() }
function closeWindow() { window.api.close() }

function onKeydown(event) {
  if (!(event.ctrlKey || event.metaKey)) return
  const key = event.key.toLowerCase()
  if (key === 'o') {
    event.preventDefault()
    store.addFolders()
  } else if (key === 'f') {
    event.preventDefault()
    searchInput.value?.focus()
  } else if (key === 'r') {
    event.preventDefault()
    store.scan()
  }
}

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
}

function formatTime(ms) {
  if (!ms) return ''
  return new Date(ms).toLocaleString('zh-CN', { hour12: false })
}

const statusText = computed(() => {
  if (store.error) return store.error
  if (!store.selectedFile) return '就绪'
  return `${store.selectedFile.path} · ${formatSize(store.selectedFile.size)} · 修改于 ${formatTime(store.selectedFile.mtime)}`
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  store.init()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="app" :data-theme="store.theme">
    <header class="titlebar">
      <div class="logo">M</div>
      <div class="app-name">MDView</div>
      <div class="app-sub">本地 Markdown 文档查看器</div>
      <div class="win-controls">
        <button title="最小化" @click="minimizeWindow"><Minus :size="13" /></button>
        <button title="最大化" @click="toggleMaximizeWindow"><Square :size="11" /></button>
        <button title="关闭" @click="closeWindow"><X :size="13" /></button>
      </div>
    </header>

    <div class="toolbar">
      <button class="btn primary" @click="store.addFolders()">
        <Plus :size="14" />
        添加文件夹
      </button>
      <div class="search">
        <Search :size="13" />
        <input ref="searchInput" v-model="store.search" type="text" placeholder="搜索文件名或目录..." />
      </div>
      <div class="toolbar-right">
        <button class="btn icon" title="展开/收起全部" @click="toggleAll">
          <component :is="expanded.size > 0 ? ChevronsDownUp : ChevronsUpDown" :size="15" />
        </button>
        <button class="btn icon" title="重新扫描 (Ctrl+R)" @click="store.scan()">
          <RefreshCw :size="14" :class="{ spinning: store.scanning }" />
        </button>
        <button class="btn icon" title="切换主题" @click="store.setTheme(store.theme === 'dark' ? 'light' : 'dark')">
          <Sun v-if="store.theme === 'dark'" :size="15" />
          <Moon v-else :size="15" />
        </button>
        <select v-model.number="store.fontSize" class="font-select" title="正文字号"
          @change="store.setFontSize(store.fontSize)">
          <option :value="12">小</option>
          <option :value="13">中</option>
          <option :value="15">大</option>
        </select>
      </div>
    </div>

    <div class="body">
      <aside class="sidebar" :style="{ width: `${store.splitter}px`, flexBasis: `${store.splitter}px` }">
        <div class="side-head">
          <span>项目目录</span>
          <span class="count">{{ store.folders.length }}</span>
        </div>
        <div class="tree">
          <div v-if="store.error" class="tree-error">{{ store.error }}</div>
          <TreeNode
            v-for="tree in store.trees"
            :key="tree.path"
            :node="tree"
            :depth="0"
            :selected-path="store.selectedFile?.path || ''"
            :expanded="expanded"
            :search="store.search"
            @select="store.openFile($event)"
            @toggle="toggleNode"
            @open-folder="store.openFolder"
            @remove-folder="store.removeFolder"
          />
          <div v-if="!store.folders.length" class="tree-empty">点击上方「添加文件夹」开始</div>
        </div>
        <div class="side-foot">
          共 {{ store.totalFiles }} 个 Markdown 文件
          <span v-if="store.truncated" class="truncated">（已截断）</span>
        </div>
      </aside>

      <div class="splitter" @mousedown="startResize" />

      <MarkdownView
        :file="store.selectedFile"
        :content="store.content"
        :error="store.error"
        :loading="store.loading"
        :font-size="store.fontSize"
      />
    </div>

    <footer class="statusbar">
      <span class="status-dot" :class="{ warn: !!store.error }" />
      <span class="status-text">{{ statusText }}</span>
      <span class="right">Markdown · UTF-8</span>
    </footer>
  </div>
</template>
