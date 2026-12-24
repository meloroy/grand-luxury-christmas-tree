// Snowfall by TRG Banks, Christmas Album (2018), CC0 1.0 Universal.
// Publisher: https://freemusicarchive.org/music/TRG_Banks/TRG_Banks_Christmas_Album/Snowfall/
// Fetch the verified original once at build/dev time, never from a visitor's browser.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const source = 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/ccCommunity/TRG_Banks/TRG_Banks_Christmas_Album/TRG_Banks_-_03_-_Snowfall.mp3'
const expected = 'e44955a675627ede7e2f63f12c33ea4e5cdbe052cfe81e1a82f3d80002f37f30'
const directory = new URL('../public/seasonal/', import.meta.url)
const target = new URL('snowfall.mp3', directory)
const hashMatches = (buffer) => createHash('sha256').update(buffer).digest('hex') === expected
try { if (hashMatches(await readFile(target))) { console.log('Seasonal audio verified'); process.exit(0) } } catch { /* download below */ }
await mkdir(directory,{recursive:true})
const response = await fetch(source,{signal:AbortSignal.timeout(90_000)})
if (!response.ok) throw new Error(`Seasonal audio download failed: HTTP ${response.status}`)
const bytes = Buffer.from(await response.arrayBuffer())
if (!hashMatches(bytes)) throw new Error('Seasonal audio checksum mismatch')
const temporary = `${fileURLToPath(target)}.tmp`
await writeFile(temporary,bytes)
await rename(temporary,target)
console.log('Seasonal audio downloaded and verified')
