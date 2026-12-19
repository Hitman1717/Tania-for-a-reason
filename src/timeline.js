// Everything on screen is a pure function of the song's clock, so picture and
// music can never drift apart, even when you pause or skip.
import publicSong from './song.json'
import publicCues from './cues.js'

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }
const TRAVEL = 1.25 // seconds the wandering cursor takes between stops

// public/local/ is git-ignored: a private song there wins over the shared one.
export async function loadTimeline() {
  try {
    const song = await fetch('/local/song.json').then((r) => r.json())
    return createTimeline(song, song.cues, '/local/song.mp3')
  } catch {
    return createTimeline(publicSong, publicCues, '/song.mp3')
  }
}

export function createTimeline(song, cues, src) {
  const { opening, drop, built, breaks, outro, captions } = cues

  function env(t) {
    const x = clamp(t * song.envRate, 0, song.env.length - 1.001)
    const i = Math.floor(x)
    return song.env[i] + (song.env[i + 1] - song.env[i]) * (x - i)
  }

  // How many lines are written after each note: [time, total, seconds to appear].
  const build = song.onsets.filter(([t]) => t >= drop - 0.1 && t <= built)
  const total = build.reduce((a, [, s]) => a + s, 0)
  const steps = opening.map((t, i) => [t, i + 1, 0.9])
  let acc = 0
  for (const [t, s] of build) {
    acc += s
    steps.push([t, Math.round(6 + 9994 * Math.pow(acc / total, 1.6)), 0.45])
  }

  function written(t) {
    if (t > outro) return Math.pow(10000, 1 - smooth((t - outro) / 2.3))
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
    for (const [a, b] of breaks) {
      if (t > a && t < b) return smooth((t - a) / (b - a))
      if (t >= b && t < b + 1.2) return Math.pow(1 - (t - b) / 1.2, 4)
    }
    return 0
  }

  // Ring of light that leaves her smile whenever the band comes back in.
  function wave(t) {
    for (const b of [drop, ...breaks.map(([, b]) => b)]) if (t >= b && t < b + 3) return (t - b) / 3
    return -1
  }

  // 0 = right up against the first line, 1 = the whole portrait.
  function pullback(t) {
    if (t < drop) return 0.2 * (t / drop)
    if (t > outro) return 1 - smooth((t - outro) / 3.3)
    return 0.2 + 0.8 * (1 - Math.pow(1 - clamp((t - drop) / cues.pull), 3))
  }

  // When nobody is moving the cursor it wanders over her by itself, like a hand
  // would: a curved move, a pause, then on.
  function wander(t, stops) {
    const path = cues.wander
    if (t < drop + 1.1 || t > outro) return null
    let i = 0
    while (i < path.length - 1 && t > path[i + 1][0] - TRAVEL) i++
    const to = stops[path[i][1]], from = i ? stops[path[i - 1][1]] : to
    const x = clamp((t - path[i][0] + TRAVEL) / TRAVEL)
    const k = x * x * x * (10 + x * (6 * x - 15))
    const bow = Math.sin(Math.PI * k) * (i % 2 ? 0.16 : -0.16)
    const dx = to[0] - from[0], dy = to[1] - from[1]
    return [
      from[0] + dx * k - dy * bow + 0.007 * Math.sin(t * 1.9) + 0.004 * Math.sin(t * 3.7 + 1),
      from[1] + dy * k + dx * bow + 0.009 * Math.sin(t * 1.5 + 2) + 0.004 * Math.sin(t * 3.1),
    ]
  }

  return {
    src,
    cues,
    duration: song.duration,
    wander,
    at: (t) => ({ n: written(t), pulse: pulse(t), env: env(t), loose: loose(t), wave: wave(t), pull: pullback(t) }),
    captionAt: (t) => captions.findIndex(([a, b]) => t >= a && t < b),
    captionText: (i) => captions[i]?.[2] ?? '',
    // While the camera is close the words fill the middle, so captions sit below.
    isLow: (i) => i >= 0 && (captions[i][0] < drop || captions[i][0] >= outro),
  }
}
