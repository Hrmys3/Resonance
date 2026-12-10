import { defineConfig } from 'vite';

export default defineConfig({
    base: './',
    optimizeDeps: { entries: ['index.html'] },
    build: {
        rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    },
});
