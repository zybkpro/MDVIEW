<script setup>
import { computed } from 'vue'
import { Folder, FolderOpen, FileText, ExternalLink, X } from 'lucide-vue-next'

const props = defineProps({
  node: { type: Object, required: true },
  depth: { type: Number, default: 0 },
  selectedPath: { type: String, default: '' },
  expanded: { type: Object, required: true },
  search: { type: String, default: '' }
})

const emit = defineEmits(['select', 'toggle', 'open-folder', 'remove-folder'])

const isDir = computed(() => props.node.type === 'dir')
const expandedNow = computed(() =>
  props.search ? hasMatch(props.node) : props.expanded.has(props.node.path)
)
const children = computed(() => {
  if (!props.node.children) return []
  if (!props.search) return props.node.children
  return props.node.children.filter(hasMatch)
})

function hasMatch(node) {
  if (node.name.toLowerCase().includes(props.search.toLowerCase())) return true
  return (node.children || []).some(hasMatch)
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char])
}

const displayName = computed(() => {
  const name = escapeHtml(props.node.name)
  if (!props.search) return name
  const index = name.toLowerCase().indexOf(props.search.toLowerCase())
  if (index < 0) return name
  return `${name.slice(0, index)}<mark>${name.slice(index, index + props.search.length)}</mark>${name.slice(index + props.search.length)}`
})

function onClick() {
  if (isDir.value) emit('toggle', props.node.path)
  else emit('select', props.node)
}
</script>

<template>
  <div class="tree-node">
    <div
      class="row"
      :class="{ root: depth === 0, selected: node.path === selectedPath }"
      :style="{ paddingLeft: `${depth * 16 + 8}px` }"
      @click="onClick"
    >
      <span class="caret">{{ isDir ? (expandedNow ? '▼' : '▶') : '' }}</span>
      <component
        :is="isDir ? (expandedNow ? FolderOpen : Folder) : FileText"
        :size="14"
        class="ico"
      />
      <span class="name" v-html="displayName" />
      <span class="tail">
        <span v-if="isDir && depth === 0" class="num">{{ node.count || 0 }}</span>
        <button
          v-if="isDir"
          class="icon-button open-icon"
          title="在文件管理器中打开"
          @click.stop="emit('open-folder', node.path)"
        >
          <ExternalLink :size="14" />
        </button>
        <button
          v-if="isDir && depth === 0"
          class="icon-button remove-icon"
          title="移除该目录"
          @click.stop="emit('remove-folder', node.path)"
        >
          <X :size="13" />
        </button>
      </span>
    </div>

    <div v-if="isDir && expandedNow">
      <TreeNode
        v-for="child in children"
        :key="child.path"
        :node="child"
        :depth="depth + 1"
        :selected-path="selectedPath"
        :expanded="expanded"
        :search="search"
        @select="emit('select', $event)"
        @toggle="emit('toggle', $event)"
        @open-folder="emit('open-folder', $event)"
        @remove-folder="emit('remove-folder', $event)"
      />
    </div>
  </div>
</template>
