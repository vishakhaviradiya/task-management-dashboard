
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '::',
    allowedHosts: ['oversweet-defrost-grab.ngrok-free.dev'],
  },
})
