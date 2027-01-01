// Run after Vite has finalized the asset names. A change to any file, including
// the service worker itself, installs a new cache alongside the previous one.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const worker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const files = readdirSync(dist, { recursive: true })
  .map(path => path.replaceAll('\\', '/'))
  .filter(path => /\.(?:html|css|js|webmanifest|png|webp|svg|woff2)$/.test(path) && path !== 'sw.js' && path !== 'og.png')
  .sort()

const hash = createHash('sha256').update(worker)
for (const path of files) hash.update(path).update(readFileSync(new URL(path, dist)))

const manifest = { version: hash.digest('hex'), urls: ['./', ...files] }
writeFileSync(new URL('sw.js', dist), 'const precache = ' + JSON.stringify(manifest) + '\n' + worker)
