import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { loadClient, publicClient } from './clients/index.js';

// Only the client's name, logo and colours are baked into the page. All reporting data sits behind the login.
export default defineConfig(() => ({
  define: { __CLIENT__: JSON.stringify(publicClient(loadClient())) },
  plugins: [tailwindcss(), react()],
}));
