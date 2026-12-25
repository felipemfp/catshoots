import { expect, it } from 'vitest'
import svg from '../art/share.svg?raw'
import { renderShare, SHARE_FILE } from '../build/share'
import cloudflare from '../cloudflare.config'
import html from '../index.html?raw'

// Ways this can fail:
//  - the picture is missing, the wrong shape, or too heavy for chat apps
//  - the page points at a picture that isn't there, or by a relative address, which chat apps ignore
//  - the picture relies on a font the build machine doesn't have

const tag = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]

it('makes a 1200 by 630 PNG that chat apps accept', () => {
  const png = renderShare(svg)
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
  expect(tag('twitter:card')).toBe('summary_large_image')
})
it('has its lettering drawn as shapes, not text', () => expect(svg).not.toMatch(/<text|font-family/))
