import { useCallback, useEffect, useRef, useState } from 'react'
import { createMosaic } from './mosaic.js'
import { loadTimeline } from './timeline.js'
import { terminalAt, ROWS } from './terminal.js'
import { NAME } from './things.js'

const lerp = (a, b, k) => a + (b - a) * k
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function App() {
  const canvas = useRef(null), audio = useRef(null)
  const countEl = useRef(null), barEl = useRef(null)
  const startedRef = useRef(false)
  const [show, setShow] = useState(null) // the song and when everything happens in it
  const ready = !!show
  const [error, setError] = useState('')
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [muted, setMuted] = useState(false)
  const [caption, setCaption] = useState(-1)
  const [line, setLine] = useState(null)
  const [term, setTerm] = useState([])

  useEffect(() => {
    let raf = 0, dead = false
    const off = []
    const on = (el, ev, fn, opt) => {
      el.addEventListener(ev, fn, opt)
      off.push(() => el.removeEventListener(ev, fn, opt))
    }

    Promise.all([createMosaic(canvas.current), loadTimeline()]).then(([art, tl]) => {
      if (dead) return
      setShow(tl)
      const m = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, over: false, hover: 0, lens: 0, used: 0, auto: false }
      let past = [], lastPush = 0, prev = performance.now()
      let userZoom = 1, zoom = 1, pan = [0, 0], panT = [0, 0]
      let cap = -1, lineId = -1, lineSince = 0, reason = '', termKey = ''
      let cam = [0, 0], scale = 1

      const move = (e) => {
        m.used = performance.now()
        m.auto = false
        if (!m.over && m.hover < 0.05) { m.x = e.clientX; m.y = e.clientY; past = [] }
        m.tx = e.clientX
        m.ty = e.clientY
        m.over = true
      }
      const leave = () => { m.over = false }
      on(window, 'pointermove', move)
      on(window, 'pointerdown', move)
      on(window, 'pointerup', (e) => { if (e.pointerType !== 'mouse') leave() })
      on(window, 'pointercancel', leave)
      on(document.documentElement, 'pointerleave', leave)

      // Scroll to lean in towards the cursor, double click to step back.
      on(canvas.current, 'wheel', (e) => {
        e.preventDefault()
        m.used = performance.now()
        const next = clamp(userZoom * Math.exp(-e.deltaY * 0.0015), 1, 9)
        const el = canvas.current
        const dx = e.clientX - el.clientWidth / 2, dy = e.clientY - el.clientHeight / 2
        const base = scale / zoom
        panT = next === 1 ? [0, 0] : [
          pan[0] + dx / scale - dx / (base * next),
          pan[1] - dy / scale + dy / (base * next),
        ]
        userZoom = next
      }, { passive: false })
      on(canvas.current, 'dblclick', () => { userZoom = 1; panT = [0, 0] })

      const frame = (now) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min(0.05, (now - prev) / 1000)
        prev = now
        const ease = (r) => 1 - Math.exp(-dt * r)
        const t = audio.current?.currentTime ?? 0
        const s = tl.at(t)
        const w = canvas.current.clientWidth, h = canvas.current.clientHeight

        // Nobody touching it for a while? Let the cursor wander over her.
        const idle = !calm && startedRef.current && !audio.current.paused && userZoom === 1 && now - m.used > 4000
        const spot = idle ? tl.wander(t, art.stops) : null
        if (spot) {
          m.tx = w / 2 + ((spot[0] - 0.5) * art.aspect - cam[0]) * scale
          m.ty = h / 2 - (0.5 - spot[1] - cam[1]) * scale
          if (!m.over && m.hover < 0.05) { m.x = m.tx; m.y = m.ty; past = [] }
          m.over = m.auto = true
        } else if (m.auto && !audio.current.paused) m.over = m.auto = false
        canvas.current.style.cursor = m.auto ? 'none' : ''

        m.x = lerp(m.x, m.tx, ease(16))
        m.y = lerp(m.y, m.ty, ease(16))
        m.hover = lerp(m.hover, m.over && startedRef.current ? 1 : 0, ease(7))

        // Wandering only brings colour; magnifying is for a real hand, so her face stays clear.
        m.lens = lerp(m.lens, m.auto ? 0 : m.hover, ease(7))

        // Camera: from one readable line, back to all of her.
        const cover = art.cover(w, h)
        const closeUp = Math.min(w * (w < 800 ? 0.86 : 0.6), 900) / art.first.w / cover
        zoom = lerp(zoom, userZoom, ease(9))
        pan = [lerp(pan[0], panT[0], ease(9)), lerp(pan[1], panT[1], ease(9))]
        const breathe = calm ? 1 : 1 + 0.018 * (1 - Math.cos(t * 0.16)) + 0.007 * s.pulse
        const far = Math.pow(closeUp, 1 - s.pull)
        scale = cover * far * breathe * zoom
        // Narrow windows frame her face; wide ones show the whole photo.
        const hx = Math.max(0, art.aspect / 2 - w / (2 * cover)), hy = Math.max(0, 0.5 - h / (2 * cover))
        const k = (1 / far - 1 / closeUp) / (1 - 1 / closeUp)
        cam = [
          lerp(art.first.x, clamp(art.faceX, -hx, hx), k) + pan[0],
          lerp(art.first.y, clamp(0.03, -hy, hy), k) + pan[1],
        ]
        // Never show past the edge of the portrait.
        const ex = Math.max(0, art.aspect / 2 - w / (2 * scale)), ey = Math.max(0, 0.5 - h / (2 * scale))
        cam = [clamp(cam[0], -ex, ex), clamp(cam[1], -ey, ey)]

        const world = (x, y) => [cam[0] + (x - w / 2) / scale, cam[1] - (y - h / 2) / scale]
        if (now - lastPush > 55) {
          past.unshift([m.x, m.y, now])
          past.length = Math.min(past.length, art.trailSize - 1)
          lastPush = now
        }
        const trail = [[...world(m.x, m.y), m.hover]]
        for (const [x, y, born] of past) trail.push([...world(x, y), Math.max(0, 1 - (now - born) / 620) * m.hover])

        const mouse = world(m.x, m.y)
        art.draw({
          w, h, dpr: Math.min(2, devicePixelRatio || 1),
          cam, scale, mouse, trail, hover: m.hover, lens: m.lens, time: t,
          radius: clamp(Math.min(w, h) * 0.34, 150, 330),
          n: s.n, env: s.env,
          loose: calm ? s.loose * 0.2 : s.loose,
          wave: calm ? -1 : s.wave,
          pulse: calm ? s.pulse * 0.3 : s.pulse,
          close: clamp(1 - (s.pull - 0.2) / 0.3, 0, 1),
        })

        if (countEl.current) {
          const n = Math.max(1, Math.round(s.n))
          countEl.current.textContent = n.toLocaleString('en-US')
          countEl.current.nextSibling.textContent = n === 1 ? ' thing' : ' things'
        }
        if (barEl.current) barEl.current.style.transform = `scaleX(${t / tl.duration})`
        const c = startedRef.current ? tl.captionAt(t) : -1
        if (c !== cap) { cap = c; setCaption(c) }
        const hit = m.hover > 0.5 && s.pull > 0.6 ? art.lineAt(...mouse) : null
        const id = hit && hit.rank < s.n ? hit.rank : -1
        // Let each reason stay long enough to read.
        const hold = m.auto ? 1500 : 350
        if (id !== lineId && (id < 0 || lineId < 0 || now - lineSince > hold)) {
          lineSince = now
          lineId = id
          if (id >= 0) reason = hit.text
          setLine(id < 0 ? null : { n: id + 1, text: hit.text })
        }
        const rows = startedRef.current ? terminalAt(tl.cues, t, s.n, reason) : []
        const rk = JSON.stringify(rows)
        if (rk !== termKey) { termKey = rk; setTerm(rows) }
      }
      raf = requestAnimationFrame(frame)
    }).catch((e) => !dead && setError(e.message))

    return () => { dead = true; cancelAnimationFrame(raf); off.forEach((f) => f()) }
  }, [])

  const play = useCallback(() => {
    audio.current.play().then(() => {
      startedRef.current = true
      setStarted(true)
      setEnded(false)
    }).catch(() => setError('The song could not play. Check the song file in public, then reload.'))
  }, [])
  const toggle = useCallback(() => (audio.current.paused ? play() : audio.current.pause()), [play])

  useEffect(() => {
    const key = (e) => {
      if (!ready || e.target.closest?.('button')) return
      if (e.code === 'Space') { e.preventDefault(); toggle() }
      if (!startedRef.current) return
      if (e.code === 'ArrowRight') audio.current.currentTime += 5
      if (e.code === 'ArrowLeft') audio.current.currentTime -= 5
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [ready, toggle])

  const seek = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    audio.current.currentTime = clamp((e.clientX - r.left) / r.width, 0, 0.999) * show.duration
    if (ended) play()
  }

  return (
    <main className={started ? 'on' : ''}>
      <canvas ref={canvas} role="img" aria-label={`A black and white portrait of ${NAME}, made of 10,000 tiny lines of text. Colour appears around the cursor.`} />
      <audio ref={audio} src={show?.src} preload="auto" muted={muted}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setEnded(true)} />

      <p className={`caption ${caption >= 0 ? 'show' : ''} ${show?.isLow(caption) ? 'low' : ''}`} key={caption}>{show?.captionText(caption)}</p>

      {started && (
        <div className="terminal" aria-hidden="true" style={{ '--rows': ROWS }}>
          <div className="bar"><i /><i /><i /><span>remember.js</span></div>
          {term.map((row, i) => (
            <p key={i} className={row.kind}><b>{row.mark}</b> {row.text}{row.caret && <em />}</p>
          ))}
        </div>
      )}

      {started && (
        <footer>
          <button onClick={ended ? play : toggle} aria-label={ended ? 'Play again' : playing ? 'Pause' : 'Play'}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {playing ? <path d="M7 5h3v14H7zM14 5h3v14h-3z" /> : <path d="M8 5l11 7-11 7z" />}
            </svg>
          </button>
          <div className="mid">
            <p className="line" hidden={!!line}><b ref={countEl}>1</b>{' thing'}</p>
            {line && <p className="line"><b>no. {line.n.toLocaleString('en-US')}</b> {line.text}</p>}
            <div className="seek" onClick={seek}><i ref={barEl} /></div>
          </div>
          <button onClick={() => setMuted((v) => !v)} aria-label={muted ? 'Unmute' : 'Mute'}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9z" />
              <path className="stroke" d={muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11'} />
            </svg>
          </button>
        </footer>
      )}

      <section className="cover" inert={started}>
        <p>{NAME},</p>
        <h1>10,000 things<br />i like about you</h1>
        {error
          ? <p className="error" role="alert">{error}</p>
          : <button className="begin" onClick={play} disabled={!ready}>{ready ? 'start the song' : 'writing them down'}</button>}
      </section>
    </main>
  )
}
