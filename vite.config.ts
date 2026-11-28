import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createTtsMiddleware } from './server/ttsMiddleware';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'finnish-tts-dev',
      configureServer(server) {
        server.middlewares.use(createTtsMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createTtsMiddleware());
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
  },
});
