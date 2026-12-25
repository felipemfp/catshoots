import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // works from any folder, such as GitHub Pages
  build: { chunkSizeWarningLimit: 1600 }, // Phaser alone is over the default limit
})
