import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 网站按需加载讲义，离线包则一起带走讲义、公式字体和 Notebook。
export default defineConfig(({ mode }) => {
  const offline = mode === 'offline'
  return {
    build: {
      outDir: offline ? 'offline' : 'dist',
      license: {fileName: 'THIRD_PARTY.md'},
    },
    plugins: offline ? [viteSingleFile({outputFileName: '手撕LLM.html'})] : [],
  }
})
