// Everything on screen is a pure function of the song's clock, so picture and
// music can never drift apart, even when you pause or skip.
import song from './song.json'

export const DURATION = song.duration
// Times are in the trimmed clip (0:08 to 0:32 of unplugged.mp3).
const DROP = 3.1 // the band comes in
const BUILT = 9.1 // last word is written by here
const BREAKS = [[14.3, 16.62]] // she drifts apart, then a strong beat pulls her back
const OUTRO = 20.42

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }

function env(t) {
  const x = clamp(t * song.envRate, 0, song.env.length - 1.001)
  const i = Math.floor(x)
  return song.env[i] + (song.env[i + 1] - song.env[i]) * (x - i)
}

// How many words are written after each note.
// The intro has almost no clear notes, so its lines arrive at a steady pace.
const intro = [0.05, 0.5, 0.95, 1.35, 1.75, 2.1, 2.45, 2.75].map((t) => [t])
const build = song.onsets.filter(([t]) => t >= DROP - 0.1 && t <= BUILT)
const total = build.reduce((a, [, s]) => a + s, 0)
const steps = intro.map(([t], i) => [t, Math.round(Math.pow(220, (i + 1) / intro.length))])
let acc = 0
for (const [t, s] of build) {
  acc += s
  steps.push([t, Math.round(220 + 9780 * Math.pow(acc / total, 1.25))])
}

function written(t) {
  if (t > OUTRO) return Math.pow(10000, 1 - smooth((t - OUTRO) / 3.1))
  let n = 1
  for (const [at, target] of steps) {
    if (t < at) break
    n += (target - n) * smooth((t - at) / 0.35)
  }
  return n
}

function pulse(t) {
  let p = 0
  for (const [at, s] of song.onsets) {
    if (at > t) break
    if (t - at < 1) p = Math.max(p, s * Math.exp(-(t - at) * 6))
  }
  return p
}

// Words come loose while the song is quiet and snap back on the beat.
function loose(t) {
  for (const [a, b] of BREAKS) {
    if (t > a && t < b) return smooth((t - a) / (b - a))
    if (t >= b && t < b + 1.2) return Math.pow(1 - (t - b) / 1.2, 4)
  }
  return 0
}

// Ring of light that leaves her smile whenever the band comes back in.
function wave(t) {
  for (const b of [DROP, BREAKS[0][1]]) if (t >= b && t < b + 3) return (t - b) / 3
  return -1
}

// 0 = right up against the first line, 1 = the whole portrait.
function pullback(t) {
  if (t < DROP) return 0.2 * (t / DROP)
  if (t > OUTRO) return 1 - smooth((t - OUTRO) / 3.3)
  return 0.2 + 0.8 * (1 - Math.pow(1 - clamp((t - DROP) / 5.5), 3))
}

export const at = (t) => ({
  n: written(t), pulse: pulse(t), env: env(t), loose: loose(t), wave: wave(t), pull: pullback(t),
})

const CAPTIONS = [
  [0.1, 1.6, 'it started with one small thing'],
  [1.7, 3.1, 'then i kept noticing'],
  [4.6, 9, '10,000 things i like about you'],
  [9.5, 13.8, 'move over her. every line is one of them'],
  [14.3, 16.5, 'some days i lose count'],
  [16.62, 19.6, 'then you smile'],
  [20.6, 999, 'i only stopped because the song did'],
]
export const captionAt = (t) => CAPTIONS.findIndex(([a, b]) => t >= a && t < b)
export const captionText = (i) => CAPTIONS[i]?.[2] ?? ''
// While the camera is close the words fill the middle, so captions sit below.
export const isLow = (i) => i === 0 || i === 1 || i === CAPTIONS.length - 1
