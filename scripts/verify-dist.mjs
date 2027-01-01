// Verify the production output for the actual Pages subpath.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const base = new URL('https://kouboyz.github.io/gh900-study/')
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'))
const start = new URL(manifest.start_url, base)
assert.equal(start.href, base.href)
assert.equal(new URL(manifest.scope, base).href, base.href)
const html = readFileSync(join(dist, 'index.html'), 'utf8')
assert.ok(html.includes(`href="${base.pathname}manifest.webmanifest"`))
const imageURL = html.match(/property="og:image" content="([^"]+)"/)?.[1]
assert.ok(imageURL?.startsWith(base.href), 'og:image must use the public Pages URL')
assert.ok(html.includes(`name="twitter:image" content="${imageURL}"`))
const imageFile = imageURL.slice(base.href.length)
assert.match(imageFile, /^og-gh900-[a-f0-9]{8}\.jpg$/)
assert.ok(readFileSync(join(dist, imageFile)).length > 0)

const worker = readFileSync(join(dist, 'sw.js'), 'utf8')
const precache = JSON.parse(worker.split('\n', 1)[0].match(/^const precache = (.*)$/)[1])
assert.ok(!precache.urls.includes(imageFile) && !precache.urls.includes('og.png'))
const themeAssets = readdirSync(dist, { recursive: true })
  .filter(path => /\.(?:webp|woff2|svg)$/.test(path))
  .map(path => path.replaceAll('\\', '/'))
for (const url of ['index.html', 'manifest.webmanifest', ...manifest.icons.map(icon => icon.src), ...themeAssets]) {
  assert.ok(precache.urls.includes(url), url)
}
for (const path of precache.urls) {
  const resolved = new URL(path, base)
  assert.ok(resolved.href.startsWith(base.href), path)
  if (path !== './') assert.ok(readFileSync(join(dist, path)).length > 0, path)
}
console.log('配信パス、オフライン用ファイルを確認しました。')
