import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { defineConfig, loadEnv } from 'vite';
import { discoverability } from './discoverability';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function getCommitSha(): string {
  const vercelSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (vercelSha) return vercelSha.slice(0, 7);
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'local-dev';
  }
}

export default defineConfig(({ mode }) => {
  const proxyTarget = process.env.VITE_DEV_PROXY_TARGET?.trim() || 'http://127.0.0.1:8082';
  return {
  plugins: [react(), tailwindcss(), discoverability(loadEnv(mode, process.cwd()).VITE_PUBLIC_SITE_URL)],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  define: {
    __NIRBHAYA_COMMIT__: JSON.stringify(getCommitSha()),
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('react-router') ||
            id.includes('@tanstack/react-query') ||
            id.includes('/scheduler/') ||
            id.includes('\\scheduler\\')
          ) {
            return 'react-vendor';
          }
          if (id.includes('firebase') || id.includes('@firebase')) return 'firebase';
          if (id.includes('leaflet')) return 'maps';
          if (id.includes('recharts') || id.includes('victory-vendor') || id.includes('/d3-') || id.includes('\\d3-')) {
            return 'charts';
          }
          if (id.includes('/three/') || id.includes('\\three\\')) return 'three';
          if (id.includes('/motion/') || id.includes('\\motion\\') || id.includes('framer-motion')) {
            return 'motion';
          }
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/prototype': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/prototype-assets': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/evidence': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/legacy': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
  };
});
