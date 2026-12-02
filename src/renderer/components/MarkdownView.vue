<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { FileText, AlertCircle } from 'lucide-vue-next'
import { renderMarkdown } from '../utils/markdown'

const props = defineProps({
  file: { type: Object, default: null },
  content: { type: String, default: '' },
  error: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  fontSize: { type: Number, default: 13 }
})

const preview = ref(null)

const html = computed(() => renderMarkdown(props.content, props.file?.path || ''))

watch(() => props.file?.path, async () => {
  await nextTick()
  if (preview.value) preview.value.scrollTop = 0
})

async function onClick(event) {
  const copyButton = event.target.closest('.copy')
  if (copyButton) {
    const code = copyButton.closest('.code-block')?.querySelector('pre code')
    if (code && navigator.clipboard) {
      await navigator.clipboard.writeText(code.innerText)
      copyButton.textContent = '已复制'
      setTimeout(() => { copyButton.textContent = '复制代码' }, 1500)
    }
    return
  }

  const link = event.target.closest('a[href]')
  if (link) {
    event.preventDefault()
    await window.api.openExternal(link.getAttribute('href'))
  }
}
</script>

<template>
  <main class="main">
    <template v-if="file">
      <div class="meta">
        <h1>{{ file.name }}</h1>
        <span class="badge">Markdown</span>
        <div class="path">{{ file.path }}</div>
      </div>

      <div v-if="loading" class="placeholder">正在读取文档...</div>
      <div v-else-if="error" class="placeholder error">
        <AlertCircle :size="18" />
        <span>{{ error }}</span>
      </div>
      <div
        v-else
        ref="preview"
        class="preview"
        :style="{ fontSize: `${fontSize}px` }"
        v-html="html"
        @click="onClick"
      />
    </template>

    <div v-else class="placeholder empty">
      <FileText :size="38" stroke-width="1.2" />
      <p class="empty-title">选择一个 Markdown 文件开始预览</p>
      <p class="empty-hint">点击左侧「添加文件夹」，自动查找项目中的 md 文档</p>
    </div>
  </main>
</template>
