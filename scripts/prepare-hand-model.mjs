// Pin the same Google MediaPipe model already used by the application. Download at
// build/dev time, so browsers fetch it from the site's own origin.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const source = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const sha256 = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
const directory = new URL('../public/mediapipe/', import.meta.url)
const target = new URL('hand_landmarker.task', directory)
const valid = (buffer) => createHash('sha256').update(buffer).digest('hex') === sha256
try {
  if (valid(await readFile(target))) {
    console.log('Hand landmarker model verified')
    process.exit(0)
  }
} catch { /* download below */ }
await mkdir(directory, { recursive: true })
const response = await fetch(source, { signal: AbortSignal.timeout(90_000) })
if (!response.ok) throw new Error(`Hand landmarker download failed: HTTP ${response.status}`)
const bytes = Buffer.from(await response.arrayBuffer())
if (!valid(bytes)) throw new Error('Hand landmarker checksum mismatch')
const temporary = `${fileURLToPath(target)}.tmp`
await writeFile(temporary, bytes)
await rename(temporary, target)
console.log('Hand landmarker model downloaded and verified')
