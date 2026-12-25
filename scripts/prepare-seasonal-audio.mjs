// No room at the inn by TRG Banks, CC0 1.0 Universal.
// Publisher: https://freemusicarchive.org/music/TRG_Banks/TRG_Banks_Christmas_Album/No_room_at_the_inn
// The MP3 is attenuated at build time, so even mobile browsers that ignore
// HTMLMediaElement.volume receive the quieter audio. No music is synthesized.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'

const source = 'https://files.freemusicarchive.org/storage-freemusicarchive-org/music/ccCommunity/TRG_Banks/TRG_Banks_Christmas_Album/TRG_Banks_-_12_-_No_room_at_the_inn.mp3'
const expected = '14a0c3bb6e4a88e81888406fa68ff8ce747600061d076270c5d68226f9a1e324'
const directory = new URL('../public/seasonal/', import.meta.url)
const target = new URL('quiet-christmas.mp3', directory)
const cache = new URL('quiet-christmas.sha256', directory)
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')
const recipe = expected + ':volume=-16dB:fade1.5:128k:v1'
try {
  const [recipeHash, outputHash] = (await readFile(cache, 'utf8')).trim().split(' ')
  if (recipeHash === hash(recipe) && outputHash === hash(await readFile(target))) {
    console.log('Quiet Christmas audio verified'); process.exit(0)
  }
} catch { /* download below */ }
const ffmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
if (ffmpeg.status !== 0) throw new Error('Install FFmpeg to prepare the quiet Christmas background music')
const response = await fetch(source, { signal: AbortSignal.timeout(90_000) })
if (!response.ok) throw new Error(`Seasonal audio download failed: HTTP ${response.status}`)
const bytes = Buffer.from(await response.arrayBuffer())
if (hash(bytes) !== expected) throw new Error('Seasonal audio checksum mismatch')
await mkdir(directory, { recursive: true })
const scratch = await mkdtemp(join(tmpdir(), 'tree-music-'))
try {
  const input = join(scratch, 'original.mp3')
  const output = join(scratch, 'quiet.mp3')
  await writeFile(input, bytes)
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', input,
    '-af', 'volume=-16dB,afade=t=in:st=0:d=1.5,afade=t=out:st=172.8:d=1.5',
    '-codec:a', 'libmp3lame', '-b:a', '128k', output], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Quiet Christmas audio conversion failed')
  const quiet = await readFile(output)
  const temporary = fileURLToPath(target) + '.tmp'
  await writeFile(temporary, quiet)
  await rename(temporary, target)
  await writeFile(cache, hash(recipe) + ' ' + hash(quiet) + '\n')
  console.log('Quiet Christmas audio downloaded, attenuated and verified')
} finally { await rm(scratch, { recursive: true, force: true }) }
