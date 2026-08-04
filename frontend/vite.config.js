import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 构建产物输出到 dist/，Docker 构建时会把 dist/ 复制进 pb_public/ 由 PocketBase 托管。
// 开发时（npm run dev）把 /api 和 /_/ 代理到本机 9001 的 PocketBase，
// 这样前端用同源的 new PocketBase('/') 就能直接打到后端，无需额外配置。
export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // 本机直接 npm run dev 时指向宿主 9001；
    // 放进 Docker 的 dev 服务时，通过环境变量改成 http://howmuch:8090（容器网络）。
    proxy: {
      '/api': process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:9001',
      '/_/': process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:9001',
    },
  },
});
