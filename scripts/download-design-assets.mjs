
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const destination = fileURLToPath(new URL('../public/design-assets/', import.meta.url))
const assets = [
  ['notes.svg', 'https://www.figma.com/api/mcp/asset/899e09c6-40f6-4a42-9072-48d44abc5496.svg'],
  ['quizzes.svg', 'https://www.figma.com/api/mcp/asset/c64e770e-b85e-48e3-9468-d48530157f5b.svg'],
  ['calendar.svg', 'https://www.figma.com/api/mcp/asset/95d81506-393f-4594-8fac-f57b280a33d6.svg'],
]
await mkdir(destination, { recursive: true })
let failed = false
for (const [filename, url] of assets) {
  const target = path.join(destination, filename)
  try {
    const existing = await readFile(target).catch(() => null)
    if (existing?.length) { console.log(filename + ': already downloaded'); continue }
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const data = Buffer.from(await response.arrayBuffer())
    if (!data.length) throw new Error('Empty response')
    const type = response.headers.get('content-type') || ''
    if (filename.endsWith('.svg') && !type.includes('svg')) throw new Error('Expected an SVG asset')
    if (filename.endsWith('.png') && !type.includes('image/png')) throw new Error('Expected a PNG asset')
    await writeFile(target, data)
    console.log(filename + ': downloaded (' + data.length + ' bytes)')
  } catch (error) {
    failed = true
    console.error(filename + ': ' + error.message)
  }
}
if (failed) {
  console.error('Some Figma assets could not be downloaded. These links expire; obtain fresh exports from the linked Figma frames if necessary.')
  process.exitCode = 1
}
