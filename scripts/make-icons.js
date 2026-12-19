// Renders public/icon.svg to the PNG sizes iOS and the manifest want.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
for (const [file, size, pad] of [['apple-touch-icon.png', 180, true], ['icon-192.png', 192, false], ['icon-512.png', 512, false]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  // iOS rounds the corners itself, so the touch icon is a full square.
  const body = pad ? svg.replace('rx="112"', 'rx="0"') : svg
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${body}`)
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname, omitBackground: true })
  await page.close()
}
await browser.close()
