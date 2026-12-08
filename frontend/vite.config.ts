import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/panel': 'http://localhost:8000',
      '/django-admin': 'http://localhost:8000',
      '/media': 'http://localhost:8000',
      '/downloads/fastprava-android.apk': 'http://localhost:8000',
      '/version.json': 'http://localhost:8000',
    },
  },
})
