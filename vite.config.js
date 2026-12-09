import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/@react-three/') || id.includes('/three/')) return 'three-vendor'
          if (id.includes('/firebase/')) return 'firebase-vendor'
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'react-vendor'
          if (id.includes('/gsap/')) return 'animation-vendor'
        },
      },
    },
  },
})
