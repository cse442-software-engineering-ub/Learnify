import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const base = (env.VITE_BASE_PATH || '/').replace(/\/?$/, '/')
  const prefix = base.replace(/\/$/, '')
  const proxy = env.VITE_API_PROXY_TARGET
    ? {
        [`${prefix}/study-groups/create`]: {
          target: env.VITE_API_PROXY_TARGET,
          changeOrigin: true,
          bypass(request) {
            if (request.method === 'GET' || request.method === 'HEAD') return request.url
          },
        },
        [`${prefix}/api`]: { target: env.VITE_API_PROXY_TARGET, changeOrigin: true },
      }
    : undefined
  return {
    plugins: [react()],
    base,
    server: { proxy },
  }
})
