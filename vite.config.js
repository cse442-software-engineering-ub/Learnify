import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import mockApi from './dev/mock-api'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview, mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'mock' && mockApi()],
  base: command === 'serve' && !isPreview ? '/' : '/CSE442/2026-Fall/cse-442t/',
}))
