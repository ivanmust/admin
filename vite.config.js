import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        ws: true,
        configure: (proxy, _options) => {
          proxy.on('error', (err, _req, _res) => {
            console.log('❌ Proxy error:', err.message);
          });
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            // Use the original URL from the request to avoid query string corruption
            const url = req.originalUrl || req.url;
            console.log(`➡️  [PROXY] ${req.method} ${url} → http://localhost:3001${url}`);
          });
          proxy.on('proxyRes', (proxyRes, req, _res) => {
            const status = proxyRes.statusCode;
            const emoji = status >= 200 && status < 300 ? '✅' : status === 404 ? '❌' : '⚠️';
            const url = req.originalUrl || req.url;
            console.log(`${emoji} [PROXY] Response ${status} from http://localhost:3001${url}`);
          });
        },
      }
    }
  }
})
