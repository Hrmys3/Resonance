import { defineConfig } from 'vite';

export default defineConfig({
    optimizeDeps: {
        entries: [
            'index.html',
            'experience.html',
            'legacy.html',
            'interval.html',
            'harmony.html',
            'learn.html',
            'challenge.html',
        ],
    },
    build: {
        rollupOptions: {
            input: {
                world: 'index.html',
                legacy: 'legacy.html',
                interval: 'interval.html',
                harmony: 'harmony.html',
                learn: 'learn.html',
                challenge: 'challenge.html',
                experience: 'experience.html',
            },
            output: {
                manualChunks: {
                    three: ['three'],
                },
            },
        },
    },
});
