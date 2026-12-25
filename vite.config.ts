import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { renderShare, SHARE_FILE } from './build/share.ts'

/** The picture chat apps show beside a shared link. */
const sharePicture: Plugin = {
  name: 'share-picture',
  apply: 'build',
  generateBundle() {
    const svg = readFileSync(new URL('./art/share.svg', import.meta.url), 'utf8')
    this.emitFile({ type: 'asset', fileName: SHARE_FILE, source: renderShare(svg) })
  },
}

export default defineConfig({
  base: './', // works from any folder, such as GitHub Pages
  build: { chunkSizeWarningLimit: 1600 }, // Phaser alone is over the default limit
  plugins: [sharePicture],
})
