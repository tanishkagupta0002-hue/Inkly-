import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { handleApi } from './server/api.js';
import { load } from './server/db.js';

// Runs the API inside the Vite dev server, so "npm run dev" is the only command needed.
function inklyApi() {
  return {
    name: 'inkly-api',
    configureServer(server) {
      load();
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api')) return next();
        try {
          const handled = await handleApi(req, res);
          if (!handled) next();
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), inklyApi()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true,
    clearMocks: true,
  },
});
