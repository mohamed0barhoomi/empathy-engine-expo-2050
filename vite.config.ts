import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { aiPlugin } from './server/aiPlugin.ts'

// base './' keeps every asset path relative, so the built exhibition works
// from any folder of any static host (and inside a platform's web-browser frame).
// aiPlugin adds /api/talk: the local bridge to the AI service for live conversations.
export default defineConfig({
  base: './',
  plugins: [react(), aiPlugin()],
  build: { chunkSizeWarningLimit: 2500 },
})
