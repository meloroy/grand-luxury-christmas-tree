// Silent Night — Catharine Eastman, LibriVox 2009; CC0 1.0 Universal.
// Source: https://commons.wikimedia.org/wiki/File:Silent_Night_Librivox_2009.ogg
// The MP3 is attenuated at build time, so even mobile browsers that ignore
// HTMLMediaElement.volume receive the quieter audio. No music is synthesized.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'

const source = 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Silent_Night_Librivox_2009.ogg'
const expected = '528eed033cb0e783a2146cb5a6678ac3cc8de6c342f26250b7a9a1b6398b20d3'
const directory = new URL('../public/seasonal/', import.meta.url)
const target = new URL('silent-night.mp3', directory)
const cache = new URL('silent-night.sha256', directory)
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')
const recipe = expected + ':volume=-7.2dB:fade1.5:128k:v1'
try {
  const [recipeHash, outputHash] = (await readFile(cache, 'utf8')).trim().split(' ')
  if (recipeHash === hash(recipe) && outputHash === hash(await readFile(target))) {
    console.log('Silent Night audio verified'); process.exit(0)
  }
} catch { /* download below */ }
const ffmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
if (ffmpeg.status !== 0) throw new Error('Install FFmpeg to prepare the quiet Christmas background music')
const response = await fetch(source, { signal: AbortSignal.timeout(90_000), headers: { 'User-Agent': 'ChristmasTreeSiteBuilder/1.0 (https://github.com/meloroy/grand-luxury-christmas-tree)' } })
if (!response.ok) throw new Error(`Seasonal audio download failed: HTTP ${response.status}`)
const bytes = Buffer.from(await response.arrayBuffer())
if (hash(bytes) !== expected) throw new Error('Seasonal audio checksum mismatch')
await mkdir(directory, { recursive: true })
const scratch = await mkdtemp(join(tmpdir(), 'tree-music-'))
try {
  const input = join(scratch, 'original.ogg')
  const output = join(scratch, 'quiet.mp3')
  await writeFile(input, bytes)
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', input,
    '-af', 'volume=-7.2dB,afade=t=in:st=0:d=1.5,afade=t=out:st=161.5:d=1.5',
    '-codec:a', 'libmp3lame', '-b:a', '128k', '-metadata', 'title=Silent Night', '-metadata', 'artist=Catharine Eastman', '-metadata', 'composer=Franz Xaver Gruber', output], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Silent Night audio conversion failed')
  const quiet = await readFile(output)
  const temporary = fileURLToPath(target) + '.tmp'
  await writeFile(temporary, quiet)
  await rename(temporary, target)
  await writeFile(cache, hash(recipe) + ' ' + hash(quiet) + '\n')
  console.log('Silent Night audio downloaded, attenuated and verified')
} finally { await rm(scratch, { recursive: true, force: true }) }
