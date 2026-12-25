import { build, type Rolldown } from 'vite'
import { expect, it } from 'vitest'
import svg from '../art/share.svg?raw'
import { SHARE_FILE } from '../build/share'
import cloudflare from '../cloudflare.config'
import html from '../index.html?raw'

// Ways this can fail:
//  - the build leaves the picture out, or makes it the wrong shape, or too heavy for chat apps
//  - the page points at a picture that isn't there, or by a relative address, which chat apps ignore
//  - the picture relies on a font the build machine doesn't have

const tag = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]

it('is built as a 1200 by 630 PNG that chat apps accept', async () => {
  const { output } = (await build({ logLevel: 'silent', build: { write: false } })) as Rolldown.RolldownOutput
  const file = output.find((f) => f.fileName === SHARE_FILE)
  if (file?.type !== 'asset') throw new Error(`the build made no ${SHARE_FILE}`)
  const png = file.source as Uint8Array
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  expect([...png.slice(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG')
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630])
  expect(png.byteLength).toBeLessThan(300_000) // WhatsApp skips heavier ones
})
it('is where the page says it is', () => {
  const site = `https://${cloudflare.worker.domains[0]}/`
  expect(tag('og:image')).toBe(site + SHARE_FILE)
  expect(tag('og:url')).toBe(site)
  expect([tag('og:image:width'), tag('og:image:height')]).toEqual(['1200', '630'])
  expect(tag('og:image:alt')).toBeTruthy()
  expect(tag('og:type')).toBe('website')
  expect(tag('og:title')).toBeTruthy()
  expect(tag('og:description')).toBeTruthy()
  expect(tag('twitter:card')).toBe('summary_large_image')
})
it('has its lettering drawn as shapes, not text', () => expect(svg).not.toMatch(/<text|font-family/))
