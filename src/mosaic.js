// Draws ~50,000 words on the GPU, each lit by the bit of photo behind it.
import { makePhrases, OPENING } from './things.js'

const EM = 64, PAD = 14, CELL_H = Math.ceil(EM * 1.3) + PAD * 2
const TRIM = 10 // atlas padding that is not drawn
const LEADING = 0.98 // row pitch / font size
const SPACE = 0.26 // between words, in ems
const TRAIL = 12

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec2 aCenter;   // phrase centre, world units
layout(location=2) in vec4 aBox;      // word offset from centre, word size
layout(location=3) in vec4 aUv;
layout(location=4) in vec2 aMeta;     // rank, seed
uniform vec2 uCam, uView, uMouse, uSmile;
uniform float uScale, uN, uTime, uLoose, uWave, uLensR, uLensM, uLens;
uniform float uEmPx, uColorR, uStage, uPitch, uHover;
uniform vec3 uTrail[${TRAIL}];
out vec2 vUv; out vec2 vPos; out float vIn; out float vTiny; out float vNear; out float vWave;
void main(){
  float v = clamp((uN + .1*max(0., uN-10.) - aMeta.x) / max(1., uN*.1), 0., 1.);
  float seed = aMeta.y;
  // Up close the opening reasons stack like a poem, then fly to their places.
  vec2 center = aCenter;
  if (aMeta.x < ${OPENING.length}.) {
    float row = (clamp(uN, 1., ${OPENING.length}.) - 1.)*.5 - aMeta.x;
    center = mix(aCenter, uCam + vec2(0., row*1.5*uPitch + .05*uView.y/uScale), uStage);
  }
  vec2 home = center + (aBox.xy + corner*aBox.zw) * (1. + .5*(1.-v));
  float a = seed*6.2831 + uTime*.12;
  vec2 drift = uLoose * (.02 + .075*fract(seed*37.7)) * vec2(cos(a), sin(a)*1.2);
  vec2 p = home + drift;
  float mag = 1.;
  vec2 d = p - uMouse; float r = length(d);
  // Magnifying lens: find the drawn radius whose source radius is r.
  if (uLens > .01 && r < uLensR && r > 1e-7) {
    float x = r/uLensR, m = 1./mix(1., uLensM, uLens), lo = x, hi = 1.;
    for (int i=0;i<14;i++){
      float q = .5*(lo+hi);
      if (q*mix(m, 1., smoothstep(0., 1., q)) < x) lo = q; else hi = q;
    }
    p = uMouse + d*(lo/x); mag = lo/x;
  }
  vec2 c0 = (p-uCam)*uScale/(uView*.5);
  // Skip whole words only: every corner must reach the same answer.
  vec2 mid = abs((center + aBox.xy + .5*aBox.zw - uCam)*uScale/(uView*.5));
  vec2 room = 1. + (aBox.zw + uLoose*.12 + uLens*uLensR)*uScale/(uView*.5);
  if (v <= 0. || mid.x > room.x || mid.y > room.y) { gl_Position = vec4(9., 9., 0., 1.); return; }
  gl_Position = vec4(c0, 0., 1.);
  vUv = mix(aUv.xy, aUv.zw, vec2(corner.x, 1.-corner.y));
  vIn = v;
  vTiny = 1.-smoothstep(4., 14., uEmPx*mag);

  vPos = p - drift;
  float near = 0.;
  if (uHover > .01) for (int i=0;i<${TRAIL};i++){
    float k = uTrail[i].z;
    near = max(near, k*(1.-smoothstep(.45, 1., distance(vPos, uTrail[i].xy)/(uColorR*(.55+.45*k)))));
  }
  float ring = distance(home, uSmile) - uWave*1.5;
  vNear = near;
  vWave = uWave < 0. ? 0. : exp(-ring*ring*260.)*(1.-uWave);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vPos; in float vIn; in float vTiny; in float vNear; in float vWave;
uniform sampler2D uAtlas, uPhoto, uMask;
uniform float uAspect, uPulse, uEnv, uClose;
out vec4 o;
void main(){
  // From afar, ink bleeds a little so she reads as a picture.
  float ink = texture(uAtlas, vUv, -.4).r;
  ink = min(1., ink*mix(1.05, 3.2, vTiny) + .22*vTiny*vTiny*vTiny);
  // The photo is read where the word is drawn, so the lens enlarges
  // the words without bending her face.
  vec2 uv = vec2(vPos.x/uAspect+.5, .5-vPos.y);
  vec3 c = texture(uPhoto, uv).rgb;
  float her = texture(uMask, uv).r;
  float L = dot(c, vec3(.3,.59,.11));
  float g = pow(clamp((L-.13)*1.62, 0., 1.), 1.3);
  float tone = g*mix(.075, 1., her) + .03 + .035*her; // keeps dark hair visible
  tone = mix(tone, max(tone, .8), uClose);   // readable while we are close up
  tone *= .8 + .28*uEnv + .22*uPulse;
  tone += vWave*.55*mix(.35, 1., her) + (1.-vIn)*.5;
  // Colour: same light, real hues. The background gets lifted too.
  float lit = (g*mix(.5, 1.05, her) + .05)*(.95+.25*uPulse);
  vec3 sat = max(vec3(0.), mix(vec3(L), c, mix(1.15, .92, her)))/max(L, .06);
  vec3 col = clamp(mix(vec3(tone), sat*lit, vNear), 0., 1.);
  float a = ink*smoothstep(0., .5, vIn);
  o = vec4(col*a, a);
}`

const image = (src) => new Promise((ok, no) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => no(new Error(`Could not load ${src}`))
  i.src = src
})

// public/local/ is git-ignored: a private photo there wins over the shared one.
async function loadPhoto() {
  for (const dir of ['/local', '']) {
    try {
      const [photo, mask, info] = await Promise.all([
        image(`${dir}/photo.jpg`), image(`${dir}/mask.png`), fetch(`${dir}/photo.json`).then((r) => r.json()),
      ])
      return { photo, mask, info }
    } catch (e) {
      if (!dir) throw new Error('The photo could not load. Check photo.jpg, mask.png and photo.json in public.')
    }
  }
}

function buildAtlas(words) {
  const size = 2048, cv = document.createElement('canvas')
  cv.width = size
  const g = cv.getContext('2d')
  const font = `600 ${EM}px Lora`
  g.font = font
  const cells = []
  let x = 0, y = 0
  for (const word of words) {
    const adv = g.measureText(word).width, w = Math.ceil(adv) + PAD * 2
    if (x + w > size) { x = 0; y += CELL_H }
    cells.push({ word, adv, w, x, y })
    x += w
  }
  const tall = (cv.height = y + CELL_H) // resizing clears the canvas and its font
  g.fillStyle = '#000'
  g.fillRect(0, 0, size, tall)
  g.fillStyle = '#fff'
  g.font = font
  const map = new Map()
  for (const { word, adv, w, x, y } of cells) {
    g.fillText(word, x + PAD, y + PAD + EM)
    map.set(word, { adv: adv / EM, w: (w - TRIM * 2) / EM, uv: [(x + TRIM) / size, (y + TRIM) / tall, (x + w - TRIM) / size, (y + CELL_H - TRIM) / tall] })
  }
  return { cv, map }
}

// Set all the lines as justified rows that exactly fill the picture.
function typeset(source, glyphs, aspect) {
  const phrases = [...source]
  const gap = 0.5
  const widths = phrases.map((p) => { let w = -SPACE; for (const c of p.split(' ')) w += glyphs.get(c).adv + SPACE; return w })
  const sum = widths.reduce((a, b) => a + b + gap, 0)
  const rows = Math.round(Math.sqrt(sum / (aspect * LEADING)))
  const pitch = 1 / rows, em = pitch / LEADING, perRow = sum / rows
  const lines = []
  let i = 0, used = 0
  for (let r = 0; r < rows; r++) {
    const start = i
    let w = 0
    while (i < phrases.length && (r === rows - 1 || used + w + widths[i] / 2 < perRow * (r + 1))) {
      // End each row with whichever upcoming line fits best, so gaps stay even.
      const left = perRow * (r + 1) - used - w
      if (r < rows - 1 && left < 22) {
        let best = i
        for (let j = i; j < Math.min(i + 60, phrases.length); j++) {
          if (Math.abs(widths[j] + gap - left) < Math.abs(widths[best] + gap - left)) best = j
        }
        ;[phrases[i], phrases[best]] = [phrases[best], phrases[i]]
        ;[widths[i], widths[best]] = [widths[best], widths[i]]
      }
      w += widths[i++] + gap
    }
    used += w
    const n = i - start
    const space = (aspect / em - (w - n * gap)) / n
    let x = -aspect / 2 + (space * em) / 2
    for (let k = start; k < i; k++) {
      const ww = widths[k] * em
      lines.push({ id: k, text: phrases[k], x: x + ww / 2, y: 0.5 - (r + 0.5) * pitch, w: ww, row: r })
      x += ww + space * em
    }
  }
  return { lines, em, rows }
}

export async function createMosaic(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (!gl) throw new Error('This needs a browser with WebGL 2. Try the latest Chrome or Edge.')
  const [{ photo, mask, info }] = await Promise.all([loadPhoto(), document.fonts.load(`600 ${EM}px Lora`, 'abc')])
  const aspect = photo.width / photo.height

  // Typeset, then swap the opening reasons into the spots nearest her smile.
  const phrases = makePhrases()
  const { cv, map } = buildAtlas([...new Set([...phrases, ...OPENING].join(' ').split(' '))])
  const sx = (info.smile[0] - 0.5) * aspect, sy = 0.5 - info.smile[1]
  const swap = (a, b) => {
    const i = phrases.indexOf(a), j = phrases.indexOf(b)
    if (i >= 0) phrases[i] = b
    phrases[j] = a
  }
  let { lines, em, rows } = typeset(phrases, map, aspect)
  const pitch = 1 / rows
  OPENING.forEach((text, i) => {
    // One per row, fanning out: 0, +1, -1, +2, -2 ... so each is easy to read.
    const y = sy + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * pitch * 1.6
    const dist = (l) => Math.hypot(l.x - sx, (l.y - y) * 6)
    const free = lines.filter((l) => !OPENING.slice(0, i).includes(l.text))
    swap(text, free.reduce((b, l) => (dist(l) < dist(b) ? l : b)).text)
    lines = typeset(phrases, map, aspect).lines
  })
  const first = lines.find((l) => l.text === OPENING[0])

  // Writing order: outwards from the first line, a little ragged.
  const rand = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x) }
  const key = (l) => (OPENING.includes(l.text) ? OPENING.indexOf(l.text) - 99 : Math.hypot(l.x - first.x, (l.y - first.y) * 1.25) * (0.72 + 0.56 * rand(l.id)))
  const ordered = lines.map((l) => [key(l), l]).sort((a, b) => a[0] - b[0]).map(([, l]) => l)
  ordered.forEach((l, i) => { l.rank = i })
  const byRow = Array.from({ length: rows }, () => [])
  lines.forEach((l) => byRow[l.row].push(l))

  let count = 0
  for (const l of lines) count += l.text.split(' ').length
  const data = new Float32Array(count * 12), ends = new Uint32Array(ordered.length)
  const h = ((CELL_H - TRIM * 2) / EM) * em, drop = -0.3 * em - (h - ((PAD - TRIM + EM) / EM) * em)
  let o = 0
  ordered.forEach((l, i) => {
    let x = -l.w / 2
    const seed = rand(i + 0.5)
    for (const word of l.text.split(' ')) {
      const g = map.get(word)
      data.set([l.x, l.y, x - ((PAD - TRIM) / EM) * em, drop, g.w * em, h, ...g.uv, i, seed], o)
      o += 12
      x += (g.adv + SPACE) * em
    }
    ends[i] = o / 12
  })

  const compile = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram()
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  const locs = {}
  const U = (k) => (k in locs ? locs[k] : (locs[k] = gl.getUniformLocation(prog, k)))
  const f1 = (k, v) => gl.uniform1f(U(k), v)
  const f2 = (k, v) => gl.uniform2f(U(k), v[0], v[1])

  gl.bindVertexArray(gl.createVertexArray())
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  for (const [loc, n, off] of [[1, 2, 0], [2, 4, 2], [3, 4, 6], [4, 2, 10]]) {
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 48, off * 4)
    gl.vertexAttribDivisor(loc, 1)
  }

  const texture = (unit, src, name, mip) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    if (mip) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    gl.uniform1i(U(name), unit)
  }
  texture(0, cv, 'uAtlas', true)
  texture(1, photo, 'uPhoto')
  texture(2, mask, 'uMask')
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0.022, 0.018, 0.022, 1)
  f1('uAspect', aspect)
  f2('uSmile', [first.x, first.y])

  const trail = new Float32Array(TRAIL * 3)

  return {
    aspect,
    stops: info.stops,
    faceX: (info.face - 0.5) * aspect,
    first,
    trailSize: TRAIL,
    // Pixels per world unit when the portrait covers the window.
    cover: (w, hh) => Math.max(hh, w / aspect),
    lineAt(x, y) {
      const row = byRow[Math.floor((0.5 - y) * rows)]
      const d = (l) => Math.abs(l.x - x) - l.w / 2
      return row?.reduce((b, l) => (d(l) < d(b) ? l : b))
    },
    draw(s) {
      const W = Math.round(s.w * s.dpr), H = Math.round(s.h * s.dpr)
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
      gl.viewport(0, 0, W, H)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const emPx = em * s.scale
      f2('uCam', s.cam)
      f2('uView', [s.w, s.h])
      f2('uMouse', s.mouse)
      f1('uScale', s.scale)
      f1('uN', s.n)
      f1('uTime', s.time)
      f1('uLoose', s.loose)
      f1('uWave', s.wave)
      f1('uLens', s.lens)
      f1('uHover', s.hover)
      f1('uLensR', (s.radius * 0.75) / s.scale)
      f1('uLensM', Math.min(2.6, Math.max(1, 17 / emPx)))
      f1('uColorR', (s.radius * 1.25) / s.scale)
      f1('uPulse', s.pulse)
      f1('uEnv', s.env)
      f1('uEmPx', emPx * s.dpr)
      f1('uClose', s.close)
      f1('uStage', s.close * s.close * (3 - 2 * s.close))
      f1('uPitch', 1 / rows)
      trail.fill(0)
      s.trail.slice(0, TRAIL).forEach((p, i) => trail.set(p, i * 3))
      gl.uniform3fv(U('uTrail[0]'), trail)
      const last = Math.min(ends.length, Math.ceil(s.n * 1.1)) - 1
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ends[Math.max(0, last)])
    },
  }
}
