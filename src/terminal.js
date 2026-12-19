// The little program that seems to be writing her. Like everything else it is a
// pure function of the song's clock. [time, kind, text]
import { NAME } from './things.js'

export const ROWS = 8
const MARK = { cmd: '$', out: '>', ok: '\u2713', warn: '!', live: '>', colour: '\u2192' }
const TYPE_SPEED = 24 // letters per second

function script({ drop, built, breaks, outro }) {
  const k = drop / 6.3
  return [
    [0.2, 'cmd', `node remember.js --for ${NAME.toLowerCase()}`],
    [1.9 * k, 'out', 'one thing at a time, slowly'],
    [3.1 * k, 'cmd', 'things.times(moments).write()'],
    [4.6 * k, 'out', '100 things x 100 moments'],
    [drop, 'live', ''],
    [built + 0.1, 'ok', '10,000 written. it looks like you'],
    [built + 0.5, 'cmd', 'cursor.wander(you)'],
    [built + 1.4, 'colour', ''],
    ...breaks.flatMap(([from, to], i) => [
      [from, 'warn', i ? 'lost count again' : 'lost count. starting again'],
      [to, 'ok', i ? 'found you again' : 'found you. it was the smile'],
      ...(breaks.length > 1 ? [[to + 1.5, 'colour', '']] : []),
    ]),
    [outro, 'cmd', 'stop()'],
    [outro + 0.8, 'warn', "error: can't stop at 10,000"],
  ]
}

export function terminalAt(cues, t, n, reason) {
  let seen = script(cues).filter(([at]) => t >= at)
  // Only the newest "what is under the cursor" row stays on screen.
  const live = seen.findLastIndex(([, kind]) => kind === 'colour')
  seen = seen.filter(([, kind], i) => kind !== 'colour' || i === live)
  return seen.map(([at, kind, text], i) => {
    const last = i === seen.length - 1
    if (kind === 'cmd') text = text.slice(0, Math.floor((t - at) * TYPE_SPEED))
    if (kind === 'live') {
      const done = t > cues.built + 0.1 ? 1 : Math.min(1, n / 10000), full = Math.round(done * 14)
      text = `writing ${'\u2588'.repeat(full)}${'\u2591'.repeat(14 - full)} ${(done === 1 ? 10000 : Math.round(n)).toLocaleString('en-US')}`
    }
    if (kind === 'colour') text = reason || 'looking'
    return { kind, mark: MARK[kind], text, caret: last }
  }).slice(-ROWS)
}
