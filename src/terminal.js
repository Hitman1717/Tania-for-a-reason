// The little program that seems to be writing her. Like everything else it is a
// pure function of the song's clock. [time, kind, text]
import { NAME } from './things.js'

export const ROWS = 8
const MARK = { cmd: '$', out: '>', ok: '\u2713', warn: '!', live: '>', colour: '\u2192' }
const TYPE_SPEED = 24 // letters per second

const SCRIPT = [
  [0.2, 'cmd', `node remember.js --for ${NAME.toLowerCase()}`],
  [1.9, 'out', 'one thing at a time, slowly'],
  [3.1, 'cmd', 'things.times(moments).write()'],
  [4.6, 'out', '100 things x 100 moments'],
  [6.3, 'live', ''],
  [11.8, 'ok', '10,000 written. it looks like you'],
  [12.2, 'cmd', 'cursor.wander(you)'],
  [13.1, 'colour', ''],
  [14.3, 'warn', 'lost count. starting again'],
  [16.62, 'ok', 'found you. it was the smile'],
  [20.42, 'cmd', 'stop()'],
  [21.2, 'warn', "error: can't stop at 10,000"],
]

export function terminalAt(t, n, reason) {
  const seen = SCRIPT.filter(([at]) => t >= at)
  return seen.map(([at, kind, text], i) => {
    const last = i === seen.length - 1
    if (kind === 'cmd') text = text.slice(0, Math.floor((t - at) * TYPE_SPEED))
    if (kind === 'live') {
      const done = t > 11.8 ? 1 : Math.min(1, n / 10000), full = Math.round(done * 14)
      text = `writing ${'\u2588'.repeat(full)}${'\u2591'.repeat(14 - full)} ${(done === 1 ? 10000 : Math.round(n)).toLocaleString('en-US')}`
    }
    if (kind === 'colour') text = reason || 'looking'
    return { kind, mark: MARK[kind], text, caret: last }
  }).slice(-ROWS)
}
