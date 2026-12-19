// Everything on screen is a pure function of the song's clock, so picture and
// music can never drift apart, even when you pause or skip.
import song from './song.json'

export const DURATION = song.duration
// Times are in the trimmed clip (0:08 to 0:32 of unplugged.mp3).
const OPENING_AT = [0.05, 1.2, 2.15, 3.1, 4.34, 5.3] // one big reason at a time
const DROP = 6.3 // strong beat: the camera pulls back and the rest pour in
const BUILT = 11.7 // last word is written by here
const BREAKS = [[14.3, 16.62]] // she drifts apart, then a strong beat pulls her back
const OUTRO = 20.42

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }

function env(t) {
  const x = clamp(t * song.envRate, 0, song.env.length - 1.001)
  const i = Math.floor(x)
  return song.env[i] + (song.env[i + 1] - song.env[i]) * (x - i)
}

// How many lines are written after each note: [time, total, seconds to appear].
const build = song.onsets.filter(([t]) => t >= DROP - 0.1 && t <= BUILT)
const total = build.reduce((a, [, s]) => a + s, 0)
const steps = OPENING_AT.map((t, i) => [t, i + 1, 0.9])
let acc = 0
for (const [t, s] of build) {
  acc += s
  steps.push([t, Math.round(6 + 9994 * Math.pow(acc / total, 1.6)), 0.45])
}

function written(t) {
  if (t > OUTRO) return Math.pow(10000, 1 - smooth((t - OUTRO) / 2.3))
  let n = 0
  for (const [at, target, takes] of steps) {
    if (t < at) break
    n += (target - n) * smooth((t - at) / takes)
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
  return 0.2 + 0.8 * (1 - Math.pow(1 - clamp((t - DROP) / 5), 3))
}

export const at = (t) => ({
  n: written(t), pulse: pulse(t), env: env(t), loose: loose(t), wave: wave(t), pull: pullback(t),
})

const CAPTIONS = [
  [0.3, 2.9, 'it started with one small thing'],
  [3.1, 6.2, 'then i kept noticing'],
  [8.4, 13.6, '10,000 things i like about you'],
  [14.3, 16.5, 'some days i lose count'],
  [16.62, 20.2, 'then you smile'],
  [20.6, 999, 'i only stopped because the song did'],
]
export const captionAt = (t) => CAPTIONS.findIndex(([a, b]) => t >= a && t < b)
export const captionText = (i) => CAPTIONS[i]?.[2] ?? ''
// While the camera is close the words fill the middle, so captions sit below.
export const isLow = (i) => i === 0 || i === 1 || i === CAPTIONS.length - 1

// When nobody is moving the cursor it wanders over her by itself, like a hand
// would: a curved move, a pause, then on. The fifth stop is "then you smile".
const ARRIVE = [8.2, 10.4, 12.6, 14.8, 16.62, 18.9]
const TRAVEL = 1.25
export function wander(t, stops) {
  if (t < 7.4 || t > OUTRO) return null
  let i = 0
  while (i < ARRIVE.length - 1 && t > ARRIVE[i + 1] - TRAVEL) i++
  const to = stops[i % stops.length], from = i ? stops[i - 1] : to
  const x = clamp((t - ARRIVE[i] + TRAVEL) / TRAVEL)
  const k = x * x * x * (10 + x * (6 * x - 15))
  const bow = Math.sin(Math.PI * k) * (i % 2 ? 0.16 : -0.16)
  const dx = to[0] - from[0], dy = to[1] - from[1]
  return [
    from[0] + dx * k - dy * bow + 0.007 * Math.sin(t * 1.9) + 0.004 * Math.sin(t * 3.7 + 1),
    from[1] + dy * k + dx * bow + 0.009 * Math.sin(t * 1.5 + 2) + 0.004 * Math.sin(t * 3.1),
  ]
}
