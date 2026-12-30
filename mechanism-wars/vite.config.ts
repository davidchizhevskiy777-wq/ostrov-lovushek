import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 }, worker: { format: 'es' }, server: { host: '127.0.0.1', port: 5183 }, preview: { host: '127.0.0.1', port: 5184 } });
