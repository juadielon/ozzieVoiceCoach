import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.API_KEY || process.env.API_KEY),
    },
    envPrefix: ['VITE_', 'API_', 'GEMINI_'],
    server: {
      port: 5173,
      host: true,
      strictPort: true,
    }
  };
});