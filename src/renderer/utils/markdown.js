import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import taskLists from 'markdown-it-task-lists'
import hljs from 'highlight.js'
import DOMPurify from 'dompurify'

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  highlight(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return hljs.highlight(code, { language: lang }).value
      } catch {
        // 语言高亮失败时回退到转义文本
      }
    }
    return md.utils.escapeHtml(code)
  }
})
  .use(anchor, { permalink: false })
  .use(taskLists, { enabled: false, label: true })

function toFileUrl(mdPath, relativePath) {
  if (/^(https?:|mailto:|tel:|data:|file:)/i.test(relativePath)) return relativePath
  const base = mdPath.replace(/\\/g, '/').replace(/\/[^/]*$/, '')
  const clean = relativePath.replace(/\\/g, '/').split('#')[0].split('?')[0]
  const stack = []
  for (const part of `${base}/${clean}`.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') stack.pop()
    else stack.push(part)
  }
  return `file:///${stack.join('/')}`
}

export function renderMarkdown(content, mdPath = '') {
  const raw = md.render(content || '')
  const clean = DOMPurify.sanitize(raw, {
    ADD_ATTR: ['target', 'rel', 'class', 'id'],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|file|mailto|tel|data):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
  })

  const container = document.createElement('div')
  container.innerHTML = clean

  container.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    if (src && !/^(https?:|data:|file:)/i.test(src)) {
      img.setAttribute('src', toFileUrl(mdPath, src))
    }
  })

  container.querySelectorAll('a').forEach((link) => {
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  })

  container.querySelectorAll('pre').forEach((pre) => {
    const code = pre.querySelector('code')
    const lang = code ? (code.className.match(/language-([\w-]+)/) || [])[1] : ''
    if (pre.parentElement?.classList.contains('code-block')) return
    const wrapper = document.createElement('div')
    wrapper.className = 'code-block'
    pre.parentNode.insertBefore(wrapper, pre)
    wrapper.appendChild(pre)
    const bar = document.createElement('div')
    bar.className = 'code-top'
    bar.innerHTML = `<span class="lang">${lang || 'text'}</span><span class="copy">复制代码</span>`
    wrapper.insertBefore(bar, pre)
  })

  return container.innerHTML
}
