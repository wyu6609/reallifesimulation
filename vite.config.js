import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  define: { __GARAGE_LOD_REVISION__: JSON.stringify('daydream-b1-d0b6ed46-v1') },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 680,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } }
  }
})
