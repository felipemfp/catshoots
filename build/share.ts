import { Resvg } from '@resvg/resvg-js'

export const SHARE_FILE = 'share.png'

/** Chat apps don't show SVG, so the build turns the picture into a PNG. */
export function renderShare(svg: string): Uint8Array {
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
}
