import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  main: {
    build: {
      emptyOutDir: false,
      rollupOptions: {
        external: ['electron']
      }
    }
  },
  preload: {
    build: {
      emptyOutDir: false,
      rollupOptions: {
        external: ['electron']
      }
    }
  },
  renderer: {
    root: resolve(projectRoot, 'src/renderer'),
    plugins: [vue()],
    build: {
      emptyOutDir: false,
      rollupOptions: {
        input: resolve(projectRoot, 'src/renderer/index.html')
      }
    }
  }
})
