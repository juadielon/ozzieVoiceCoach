import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    define: {},
    server: {
      port: 5173,
      host: true,
      strictPort: true,
      proxy: {
        '/local-ai': {
          target: 'http://local-ai:8080',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/local-ai/, ''),
        },
        '/melo-tts': {
          target: 'http://melo-tts:8080',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/melo-tts/, ''),
        },
      },
    }
  };
});