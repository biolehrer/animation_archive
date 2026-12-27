// Morph vom geschriebenen Zeichen (Strich-Umrisse aus Make Me a Hanzi) in das gedruckte (Schriftglyphe).
// Beide Formen werden als Bild gerastert und in Abstandsfelder (signed distance fields) umgerechnet; der Übergang
// mischt die Felder und zieht die Kante bei 0. Kein Vektor-Umriss der Schrift nötig (die Systemschrift lässt sich im
// Browser nicht auslesen, nur zeichnen), keine vorgefertigten Daten.

const INF = 1e20

/** quadrierter euklidischer Abstand, 1D (Felzenszwalb & Huttenlocher) */
function edt1d(grid, offset, stride, length, f, v, z) {
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride]
  for (let q = 1, k = 0, s = 0; q < length; q++) {
    do {
      const r = v[k]
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  for (let q = 0, k = 0; q < length; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    const qr = q - r
    grid[offset + q * stride] = f[r] + qr * qr
  }
}

function edt(grid, w, h, tmp) {
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, tmp.f, tmp.v, tmp.z)
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, tmp.f, tmp.v, tmp.z)
}

/**
 * Abstandsfeld aus Deckung (0…1 je Pixel): negativ innen, positiv außen, in Pixeln. Kantenpixel zählen mit ihrem
 * Anteil (wie Mapbox tiny-sdf), damit die Kante weich bleibt.
 */
export function sdf(alpha, w, h) {
  const n = w * h
  const outer = new Float32Array(n)
  const inner = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = alpha[i]
    if (a >= 0.999) {
      outer[i] = 0
      inner[i] = INF
    } else if (a <= 0.001) {
      outer[i] = INF
      inner[i] = 0
    } else {
      const d = 0.5 - a
      outer[i] = d > 0 ? d * d : 0
      inner[i] = d < 0 ? d * d : 0
    }
  }
  const m = Math.max(w, h)
  const tmp = { f: new Float32Array(m), v: new Uint16Array(m), z: new Float32Array(m + 1) }
  edt(outer, w, h, tmp)
  edt(inner, w, h, tmp)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i])
  return out
}

/**
 * Daten für einen Morph. `strokes`: Deckung je geschriebenem Strich (Float32Array w·h, schon über das gedruckte
 * gelegt), `print`: Deckung des gedruckten Zeichens. Jeder Strich bekommt den Teil der Druckform, der ihm am nächsten
 * liegt (mit 1,5 px Überlappung, damit zwischen zwei Teilen keine Haarlinie bleibt). Je Strich wird nur sein Rahmen
 * gerechnet und gespeichert.
 */
export function prepare(strokes, print, w, h, { margin = 6, overlap = 1.5 } = {}) {
  const n = w * h
  const dW = strokes.map((a) => sdf(a, w, h))
  // nächster Strich je Pixel der Druckform
  const best = new Float32Array(n).fill(INF)
  for (const d of dW) for (let i = 0; i < n; i++) if (d[i] < best[i]) best[i] = d[i]
  const parts = []
  const dAll = sdf(print, w, h)
  for (let s = 0; s < strokes.length; s++) {
    const d = dW[s]
    const own = new Float32Array(n)
    let x0 = w, y0 = h, x1 = -1, y1 = -1
    let area = 0, cx = 0, cy = 0, wArea = 0, wx = 0, wy = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const p = print[i]
        if (p > 0 && d[i] <= best[i] + overlap) {
          own[i] = p
          area += p
          cx += p * x
          cy += p * y
        }
        const a = strokes[s][i]
        if (a > 0) {
          wArea += a
          wx += a * x
          wy += a * y
        }
        if (own[i] > 0 || a > 0) {
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
    if (x1 < 0) continue
    const dP = sdf(own, w, h)
    x0 = Math.max(0, x0 - margin)
    y0 = Math.max(0, y0 - margin)
    x1 = Math.min(w - 1, x1 + margin)
    y1 = Math.min(h - 1, y1 + margin)
    const bw = x1 - x0 + 1
    const bh = y1 - y0 + 1
    const a = new Float32Array(bw * bh)
    const b = new Float32Array(bw * bh)
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        const i = (y + y0) * w + x + x0
        a[y * bw + x] = d[i]
        b[y * bw + x] = area > 0 ? dP[i] : margin
      }
    parts.push({
      x0, y0, bw, bh, a, b,
      // Verschiebung der Schwerpunkte (für „Gleiten“)
      dx: area > 0 && wArea > 0 ? cx / area - wx / wArea : 0,
      dy: area > 0 && wArea > 0 ? cy / area - wy / wArea : 0,
    })
  }
  const dWAll = sdf(unionAlpha(strokes, n), w, h)
  return { w, h, parts, dAll, dWAll }
}

function unionAlpha(list, n) {
  const u = new Float32Array(n)
  for (const a of list) for (let i = 0; i < n; i++) u[i] = Math.max(u[i], a[i])
  return u
}

/** bilinear aus einem Feld lesen; außerhalb des Rahmens: Randwert plus Abstand zum Rahmen */
function sample(f, bw, bh, x, y) {
  if (x < 0 || y < 0 || x > bw - 1 || y > bh - 1) {
    const cx = x < 0 ? 0 : x > bw - 1 ? bw - 1 : x
    const cy = y < 0 ? 0 : y > bh - 1 ? bh - 1 : y
    return sample(f, bw, bh, cx, cy) + Math.hypot(x - cx, y - cy)
  }
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const x1 = Math.min(bw - 1, x0 + 1), y1 = Math.min(bh - 1, y0 + 1)
  const fx = x - x0, fy = y - y0
  const a = f[y0 * bw + x0], b = f[y0 * bw + x1], c = f[y1 * bw + x0], d = f[y1 * bw + x1]
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy
}

/**
 * Abstandsfeld zur Zeit: `mix(s)` gibt je Strich s den Anteil 0…1 der Druckform, `move(s)` den Anteil des Weges
 * (Gleiten; 0 = ohne Bewegung). Ergebnis: Feld w·h (Minimum über alle Striche = Vereinigung).
 */
export function fieldAt(m, mix, move, out) {
  const { w, h, parts } = m
  out.fill(INF)
  for (let s = 0; s < parts.length; s++) {
    const p = parts[s]
    const t = mix(s)
    const g = move ? move(s) : 0
    if (!g) {
      for (let y = 0; y < p.bh; y++) {
        let o = (y + p.y0) * w + p.x0
        let i = y * p.bw
        for (let x = 0; x < p.bw; x++, o++, i++) {
          const v = p.a[i] + (p.b[i] - p.a[i]) * t
          if (v < out[o]) out[o] = v
        }
      }
    } else {
      // geschriebene Form wandert um g·Δ, gedruckte kommt von (g−1)·Δ: beide liegen zur Zeit an derselben Stelle
      const ax = g * p.dx, ay = g * p.dy
      const bx = (g - 1) * p.dx, by = (g - 1) * p.dy
      const pad = Math.ceil(Math.max(Math.abs(p.dx), Math.abs(p.dy)))
      for (let yy = -pad; yy < p.bh + pad; yy++) {
        const Y = yy + p.y0
        if (Y < 0 || Y >= h) continue
        for (let xx = -pad; xx < p.bw + pad; xx++) {
          const X = xx + p.x0
          if (X < 0 || X >= w) continue
          const va = sample(p.a, p.bw, p.bh, xx - ax, yy - ay)
          const vb = sample(p.b, p.bw, p.bh, xx - bx, yy - by)
          const v = va + (vb - va) * t
          const o = Y * w + X
          if (v < out[o]) out[o] = v
        }
      }
    }
  }
  return out
}

/** ganzes Zeichen auf einmal mischen (ohne Zuordnung der Striche) */
export function fieldWhole(m, t, out) {
  const { dAll, dWAll } = m
  for (let i = 0; i < out.length; i++) out[i] = dWAll[i] + (dAll[i] - dWAll[i]) * t
  return out
}

/** Feld in Pixel (RGBA) mit Farbe `rgb`; `soft` > 1 macht die Kante weicher (Tusche, die noch nass ist) */
export function paint(field, img, rgb, soft = 1, alphaScale = 1, grow = 0) {
  const d = img.data
  const k = 1 / soft
  for (let i = 0, j = 0; i < field.length; i++, j += 4) {
    let a = 0.5 - (field[i] - grow) * k
    a = a < 0 ? 0 : a > 1 ? 1 : a
    d[j] = rgb[0]
    d[j + 1] = rgb[1]
    d[j + 2] = rgb[2]
    d[j + 3] = a * 255 * alphaScale
  }
}

/** bilinear aus einem vollen Feld w·h, außerhalb: Randwert plus Abstand */
export function at(f, w, h, x, y) {
  return sample(f, w, h, x, y)
}

/**
 * Verschiebungsfeld v (auf einem groben Gitter g·g über dem Bild): zu jedem Punkt der Druckform der passende Punkt
 * der geschriebenen Form (x + v). Gefunden wie bei der „Demons“-Registrierung medizinischer Bilder: die Abstandsfelder
 * schieben sich Schritt für Schritt aufeinander zu, das Feld wird nach jedem Schritt geglättet. Erst grob, dann fein.
 */
export function register(dW, dP, w, h, { levels = [16, 32, 64], iters = 40, band = 0.12, sigma = 1.2 } = {}) {
  let g = levels[0]
  let vx = new Float32Array(g * g)
  let vy = new Float32Array(g * g)
  const bandPx = band * w
  for (let li = 0; li < levels.length; li++) {
    const G = levels[li]
    if (G !== g) {
      // hochrechnen
      const nx = new Float32Array(G * G), ny = new Float32Array(G * G)
      for (let j = 0; j < G; j++)
        for (let i = 0; i < G; i++) {
          const sx = ((i + 0.5) / G) * g - 0.5, sy = ((j + 0.5) / G) * g - 0.5
          nx[j * G + i] = sample(vx, g, g, sx, sy)
          ny[j * G + i] = sample(vy, g, g, sx, sy)
        }
      vx = nx; vy = ny; g = G
    }
    const cell = w / g
    const tx = new Float32Array(g * g), ty = new Float32Array(g * g)
    for (let it = 0; it < iters; it++) {
      for (let j = 0; j < g; j++)
        for (let i = 0; i < g; i++) {
          const k = j * g + i
          const px = (i + 0.5) * cell - 0.5, py = (j + 0.5) * cell - 0.5
          const b = sample(dP, w, h, px, py)
          const qx = px + vx[k], qy = py + vy[k]
          const a = sample(dW, w, h, qx, qy)
          if (Math.min(Math.abs(a), Math.abs(b)) > bandPx) continue
          const e = 0.75 * cell
          const gx = (sample(dW, w, h, qx + e, qy) - sample(dW, w, h, qx - e, qy)) / (2 * e)
          const gy = (sample(dW, w, h, qx, qy + e) - sample(dW, w, h, qx, qy - e)) / (2 * e)
          const diff = a - b
          const den = gx * gx + gy * gy + (diff * diff) / (cell * cell)
          if (den < 1e-6) continue
          vx[k] -= (diff * gx) / den
          vy[k] -= (diff * gy) / den
        }
      blur(vx, g, sigma, tx)
      blur(vy, g, sigma, ty)
    }
  }
  return { g, vx, vy }
}

/** Gauß ungefähr über drei Kastenfilter (Radius aus sigma), an Ort und Stelle */
function blur(f, g, sigma, tmp) {
  const r = Math.max(1, Math.round(sigma))
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < g; j++)
      for (let i = 0; i < g; i++) {
        let s = 0, n = 0
        for (let d = -r; d <= r; d++) {
          const ii = i + d
          if (ii >= 0 && ii < g) { s += f[j * g + ii]; n++ }
        }
        tmp[j * g + i] = s / n
      }
    for (let j = 0; j < g; j++)
      for (let i = 0; i < g; i++) {
        let s = 0, n = 0
        for (let d = -r; d <= r; d++) {
          const jj = j + d
          if (jj >= 0 && jj < g) { s += tmp[jj * g + i]; n++ }
        }
        f[j * g + i] = s / n
      }
  }
}

/**
 * Abstandsfeld zur Zeit mit Verschiebung: `warp` 0…1 (wie weit die Form schon gewandert ist), `mix(x, y)` 0…1 Anteil der
 * Druckform an der Stelle (für Wellen; sonst fest).
 */
export function fieldWarp(dW, dP, w, h, reg, warp, mix, out) {
  const { g, vx, vy } = reg
  const s = g / w
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Verschiebung am Ort der Druckform, einmal nachgebessert
      let gx = (x + 0.5) * s - 0.5, gy = (y + 0.5) * s - 0.5
      let ux = sample(vx, g, g, gx, gy), uy = sample(vy, g, g, gx, gy)
      const wp = typeof warp === 'number' ? warp : warp(x, y)
      const bx = x - (1 - wp) * ux, by = y - (1 - wp) * uy
      gx = (bx + 0.5) * s - 0.5; gy = (by + 0.5) * s - 0.5
      ux = sample(vx, g, g, gx, gy); uy = sample(vy, g, g, gx, gy)
      const px = x - (1 - wp) * ux, py = y - (1 - wp) * uy
      const a = sample(dW, w, h, px + ux, py + uy)
      const b = sample(dP, w, h, px, py)
      const t = typeof mix === 'number' ? mix : mix(x, y)
      out[y * w + x] = a + (b - a) * t
    }
  return out
}

/**
 * Welcher Teil der Druckform gehört zu welchem geschriebenen Strich? Optimaler Transport (Sinkhorn) zwischen der
 * Tinte beider Formen auf einem groben Gitter: Jede Form gibt ihre ganze Tinte ab und nimmt gleich viel auf, deshalb
 * kann ein Strich nicht einfach verschwinden, während ein anderer die doppelte Fläche bekommt. Ergebnis: je Pixel der
 * Druckform das Gewicht je Strich (Float32Array je Strich, w·h).
 */
export let SHARE = 0.45
export function setShare(v) { SHARE = v }
export function assign(strokes, print, w, h, { G = 40, eps = 0.0025, iters = 120 } = {}) {
  const cell = w / G
  const N = strokes.length
  const coarse = (alpha) => {
    const out = new Float64Array(G * G)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x]
      if (a) out[Math.min(G - 1, Math.floor(y / cell)) * G + Math.min(G - 1, Math.floor(x / cell))] += a
    }
    return out
  }
  const cs = strokes.map(coarse)
  const cp = coarse(print)
  const min = cell * cell * 0.08
  const A = [], B = []
  for (let k = 0; k < G * G; k++) {
    let m = 0
    for (let s = 0; s < N; s++) m += cs[s][k]
    if (m > min) A.push({ k, m, frac: cs.map((c) => c[k] / m) })
    if (cp[k] > min) B.push({ k, m: cp[k] })
  }
  const sa = A.reduce((s, p) => s + p.m, 0), sb = B.reduce((s, p) => s + p.m, 0)
  const na = A.length, nb = B.length
  const K = new Float64Array(na * nb)
  for (let i = 0; i < na; i++) {
    const xi = (A[i].k % G) / G, yi = Math.floor(A[i].k / G) / G
    for (let j = 0; j < nb; j++) {
      const xj = (B[j].k % G) / G, yj = Math.floor(B[j].k / G) / G
      K[i * nb + j] = Math.exp(-((xi - xj) ** 2 + (yi - yj) ** 2) / eps)
    }
  }
  const a = A.map((p) => p.m / sa), b = B.map((p) => p.m / sb)
  const u = new Float64Array(na).fill(1), v = new Float64Array(nb).fill(1)
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < na; i++) { let s = 0; for (let j = 0; j < nb; j++) s += K[i * nb + j] * v[j]; u[i] = a[i] / (s + 1e-300) }
    for (let j = 0; j < nb; j++) { let s = 0; for (let i = 0; i < na; i++) s += K[i * nb + j] * u[i]; v[j] = b[j] / (s + 1e-300) }
  }
  // Gewicht je Strich an jedem groben Punkt der Druckform
  const wg = Array.from({ length: N }, () => new Float32Array(G * G))
  for (let j = 0; j < nb; j++) {
    const acc = new Float64Array(N)
    let tot = 0
    for (let i = 0; i < na; i++) {
      const p = u[i] * K[i * nb + j] * v[j]
      if (!p) continue
      tot += p
      const f = A[i].frac
      for (let s = 0; s < N; s++) acc[s] += p * f[s]
    }
    for (let s = 0; s < N; s++) wg[s][B[j].k] = tot > 0 ? acc[s] / tot : 0
  }
  // leere Zellen mit dem Nachbarn füllen, damit sich die Gewichte glatt auf volle Auflösung ziehen lassen
  const has = new Uint8Array(G * G)
  for (const p of B) has[p.k] = 1
  for (let round = 0; round < 3; round++) {
    const next = has.slice()
    for (let k = 0; k < G * G; k++) {
      if (has[k]) continue
      const x = k % G, y = Math.floor(k / G)
      let n = 0
      const acc = new Float64Array(N)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy
        if (X < 0 || Y < 0 || X >= G || Y >= G || !has[Y * G + X]) continue
        n++
        for (let s2 = 0; s2 < N; s2++) acc[s2] += wg[s2][Y * G + X]
      }
      if (n) { for (let s2 = 0; s2 < N; s2++) wg[s2][k] = acc[s2] / n; next[k] = 1 }
    }
    has.set(next)
  }
  // je Pixel der Druckform: Strich mit dem größten Gewicht (bilinear)
  const label = new Int16Array(w * h).fill(-1)
  const second = new Int16Array(w * h).fill(-1)
  const ratio = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!print[i]) continue
    const gx = (x + 0.5) / cell - 0.5, gy = (y + 0.5) / cell - 0.5
    let b1 = -1, v1 = -1, b2 = -1, v2 = -1
    for (let s2 = 0; s2 < N; s2++) {
      const v = sample(wg[s2], G, G, gx, gy)
      if (v > v1) { b2 = b1; v2 = v1; b1 = s2; v1 = v } else if (v > v2) { b2 = s2; v2 = v }
    }
    label[i] = b1
    second[i] = b2
    ratio[i] = v1 > 0 ? v2 / v1 : 0
  }
  // kleine abgesprengte Stücke eines Strichs gehören zum Nachbarn
  const comp = new Int32Array(w * h).fill(-1)
  const comps = []
  for (let i = 0; i < w * h; i++) {
    if (label[i] < 0 || comp[i] >= 0) continue
    const id = comps.length, lab = label[i], stack = [i], px = []
    comp[i] = id
    while (stack.length) {
      const q = stack.pop(); px.push(q)
      const x = q % w, y = (q - x) / w
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue
        const r = Y * w + X
        if (comp[r] < 0 && label[r] === lab) { comp[r] = id; stack.push(r) }
      }
    }
    comps.push({ lab, px })
  }
  const biggest = new Float64Array(N)
  for (const c of comps) biggest[c.lab] = Math.max(biggest[c.lab], c.px.length)
  for (const c of comps) if (c.px.length < 0.25 * biggest[c.lab]) for (const q of c.px) if (second[q] >= 0) label[q] = second[q]
  // jeder Teil greift 1,5 px über seine Grenze, damit beim Zusammensetzen keine Haarlinie bleibt
  const out = Array.from({ length: N }, () => new Float32Array(w * h))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!print[i]) continue
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dy * dy > 2.5) continue
      const X = x + dx, Y = y + dy
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue
      const l = label[Y * w + X]
      if (l >= 0) out[l][i] = print[i]
    }
    // wo zwei Striche fast gleich viel Anspruch haben (Strich längs geteilt), bekommen beide die Tinte
    if (second[i] >= 0 && ratio[i] >= SHARE) out[second[i]][i] = print[i]
  }
  return out
}

/**
 * Verschiebungsfeld wie `register`, aber nur über dem Quadrat (x0, y0, size) und mit Startverschiebung (ix, iy).
 */
export function registerRegion(dW, dP, w, h, x0, y0, size, ix, iy, { levels = [8, 16, 32], iters = 40, band = 0.12, sigma = 1.2, init = null } = {}) {
  let g = levels[0]
  let vx = new Float32Array(g * g).fill(ix)
  let vy = new Float32Array(g * g).fill(iy)
  if (init) {
    // Startfeld (z. B. aus der Mittellinie) auf das grobe Gitter übertragen
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const sx = ((i + 0.5) / g) * init.g - 0.5, sy = ((j + 0.5) / g) * init.g - 0.5
      vx[j * g + i] = sample(init.vx, init.g, init.g, sx, sy)
      vy[j * g + i] = sample(init.vy, init.g, init.g, sx, sy)
    }
  }
  const bandPx = band * w
  for (const G of levels) {
    if (G !== g) {
      const nx = new Float32Array(G * G), ny = new Float32Array(G * G)
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const sx = ((i + 0.5) / G) * g - 0.5, sy = ((j + 0.5) / G) * g - 0.5
        nx[j * G + i] = sample(vx, g, g, sx, sy)
        ny[j * G + i] = sample(vy, g, g, sx, sy)
      }
      vx = nx; vy = ny; g = G
    }
    const cell = size / g
    const tx = new Float32Array(g * g), ty = new Float32Array(g * g)
    for (let it = 0; it < iters; it++) {
      for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
        const k = j * g + i
        const px = x0 + (i + 0.5) * cell - 0.5, py = y0 + (j + 0.5) * cell - 0.5
        const b = sample(dP, w, h, px, py)
        const qx = px + vx[k], qy = py + vy[k]
        const a = sample(dW, w, h, qx, qy)
        if (Math.min(Math.abs(a), Math.abs(b)) > bandPx) continue
        const e = Math.max(0.75, 0.75 * cell)
        const gx = (sample(dW, w, h, qx + e, qy) - sample(dW, w, h, qx - e, qy)) / (2 * e)
        const gy = (sample(dW, w, h, qx, qy + e) - sample(dW, w, h, qx, qy - e)) / (2 * e)
        const diff = a - b
        const den = gx * gx + gy * gy + (diff * diff) / (cell * cell)
        if (den < 1e-6) continue
        vx[k] -= (diff * gx) / den
        vy[k] -= (diff * gy) / den
      }
      blur(vx, g, sigma, tx)
      blur(vy, g, sigma, ty)
    }
  }
  return { g, vx, vy, x0, y0, size }
}

/**
 * Je Strich eigener Morph, alle zusammen vereinigt. parts: [{ dW, dP, reg, rect: [x0, y0, x1, y1] }]; `warp(s)`,
 * `mix(s)` je Strich.
 */
export function fieldStrokes(parts, w, h, warp, mix, out, k = 0) {
  // außerhalb aller Striche: weit draußen (endlich, damit sich das Feld glätten lässt)
  out.fill(64)
  parts.forEach((pt, s) => {
    const { dW, dP, reg } = pt
    const { g, vx, vy, x0: rx, y0: ry, size } = reg
    const sc = g / size
    const wp = warp(s), t = mix(s)
    const [X0, Y0, X1, Y1] = pt.rect
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      let gx = (x - rx + 0.5) * sc - 0.5, gy = (y - ry + 0.5) * sc - 0.5
      let ux = sample(vx, g, g, gx, gy), uy = sample(vy, g, g, gx, gy)
      const bx = x - (1 - wp) * ux, by = y - (1 - wp) * uy
      gx = (bx - rx + 0.5) * sc - 0.5; gy = (by - ry + 0.5) * sc - 0.5
      ux = sample(vx, g, g, gx, gy); uy = sample(vy, g, g, gx, gy)
      const px = x - (1 - wp) * ux, py = y - (1 - wp) * uy
      const a = sample(dW, w, h, px + ux, py + uy)
      const b = sample(dP, w, h, px, py)
      const v = a + (b - a) * t
      const o = y * w + x
      const c = out[o]
      if (k > 0) {
        // weiche Vereinigung: wo zwei Striche aneinanderstoßen, bleibt keine Haarlinie
        const hh = Math.max(k - Math.abs(c - v), 0) / k
        out[o] = Math.min(c, v) - hh * hh * k * 0.25
      } else if (v < c) out[o] = v
    }
  })
  return out
}

/** Feld weichzeichnen (Kastenfilter, Radius r Pixel, zweimal), an Ort und Stelle */
export function smooth(f, w, h, r, tmp) {
  if (r < 1) return f
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let s = 0
      const row = y * w
      for (let x = -r; x <= r; x++) s += f[row + Math.min(w - 1, Math.max(0, x))]
      for (let x = 0; x < w; x++) {
        tmp[row + x] = s / (2 * r + 1)
        s += f[row + Math.min(w - 1, x + r + 1)] - f[row + Math.max(0, x - r)]
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0
      for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]
      for (let y = 0; y < h; y++) {
        f[y * w + x] = s / (2 * r + 1)
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]
      }
    }
  }
  return f
}

/** Skelett einer Maske (Zhang-Suen-Verdünnung), Uint8Array */
export function thin(mask, w, h) {
  const m = mask.slice()
  const del = []
  let changed = true
  const P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x])
  while (changed) {
    changed = false
    for (let step = 0; step < 2; step++) {
      del.length = 0
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!m[y * w + x]) continue
        const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1)
        const p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1)
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
        if (B < 2 || B > 6) continue
        const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
        let A = 0
        for (let i = 0; i < 8; i++) if (!seq[i] && seq[i + 1]) A++
        if (A !== 1) continue
        if (step === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue
        del.push(y * w + x)
      }
      for (const i of del) m[i] = 0
      if (del.length) changed = true
    }
  }
  return m
}

/**
 * Zuordnung über die Mittellinien: Die Mittellinien der geschriebenen Striche (aus den Strichdaten) und das Skelett der
 * Druckform werden als gleich schwere Punkte je Längeneinheit verglichen (optimaler Transport, mit Richtung). So zählt
 * die Länge eines Strichs, nicht seine Dicke (Song-Schrift: dünne Waagerechte, dicke Senkrechte). Danach bekommt jeder
 * Pixel der Druckform den Strich, dessen Skelettstück auf dem Weg durch die Tinte am nächsten ist.
 * medians: je Strich Punkte [x, y] in Pixeln.
 */
export function assignByMedians(medians, print, w, h, strokeAlphas, { step = 2, eps = 0.0018, dirWeight = 0.004, iters = 150, share = 1.5 } = {}) {
  const N = medians.length
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) mask[i] = print[i] > 0.5 ? 1 : 0
  const sk = thin(mask, w, h)
  // Skelettpunkte, ausgedünnt auf etwa `step` Abstand
  const taken = new Uint8Array(Math.ceil(w / step) * Math.ceil(h / step))
  const B = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!sk[y * w + x]) continue
    const c = Math.floor(y / step) * Math.ceil(w / step) + Math.floor(x / step)
    if (taken[c]) continue
    taken[c] = 1
    // Richtung aus den Skelettpixeln in der Nähe
    let sxx = 0, syy = 0, sxy = 0, n = 0
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const X = x + dx, Y = y + dy
      if (X < 0 || Y < 0 || X >= w || Y >= h || !sk[Y * w + X]) continue
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy; n++
    }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
    B.push({ x, y, tx: Math.cos(ang), ty: Math.sin(ang), i: y * w + x })
  }
  // Mittellinien gleichmäßig abtasten
  const A = []
  medians.forEach((pts, s) => {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]
      const len = Math.hypot(x1 - x0, y1 - y0)
      const n = Math.max(1, Math.round(len / step))
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n
        A.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, tx: (x1 - x0) / (len || 1), ty: (y1 - y0) / (len || 1), s })
      }
    }
  })
  const na = A.length, nb = B.length
  const K = new Float64Array(na * nb)
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    const dx = (A[i].x - B[j].x) / w, dy = (A[i].y - B[j].y) / w
    const cos = Math.abs(A[i].tx * B[j].tx + A[i].ty * B[j].ty)
    K[i * nb + j] = Math.exp(-(dx * dx + dy * dy + dirWeight * (1 - cos)) / eps)
  }
  const u = new Float64Array(na).fill(1), v = new Float64Array(nb).fill(1)
  const a = 1 / na, b = 1 / nb
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < na; i++) { let s = 0; for (let j = 0; j < nb; j++) s += K[i * nb + j] * v[j]; u[i] = a / (s + 1e-300) }
    for (let j = 0; j < nb; j++) { let s = 0; for (let i = 0; i < na; i++) s += K[i * nb + j] * u[i]; v[j] = b / (s + 1e-300) }
  }
  // Anspruch der Striche je Skelettpunkt
  const claim = new Map()
  for (let j = 0; j < nb; j++) {
    const acc = new Float64Array(N)
    for (let i = 0; i < na; i++) acc[A[i].s] += u[i] * K[i * nb + j]
    claim.set(B[j].i, acc)
  }
  // Skelett in Äste zerlegen (an Kreuzungen getrennt); jeder Ast gehört ganz einem Strich, so zerfällt kein Punkt
  const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
  const deg = (i) => { const x = i % w, y = (i - x) / w; let n = 0; for (const [dx, dy] of NB8) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && sk[Y * w + X]) n++ } return n }
  const junction = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) if (sk[i] && deg(i) >= 3) junction[i] = 1
  const flood = (start, ok, id, lab) => {
    const st = [start], px = []
    lab[start] = id
    while (st.length) {
      const q = st.pop(); px.push(q)
      const x = q % w, y = (q - x) / w
      for (const [dx, dy] of NB8) {
        const X = x + dx, Y = y + dy
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue
        const r = Y * w + X
        if (lab[r] < 0 && ok(r)) { lab[r] = id; st.push(r) }
      }
    }
    return px
  }
  const segOf = new Int32Array(w * h).fill(-1)
  const segs = []
  for (let i = 0; i < w * h; i++) if (sk[i] && !junction[i] && segOf[i] < 0) segs.push({ px: flood(i, (r) => sk[r] && !junction[r], segs.length, segOf) })
  const nodeOf = new Int32Array(w * h).fill(-1)
  const nodes = []
  for (let i = 0; i < w * h; i++) if (junction[i] && nodeOf[i] < 0) nodes.push({ px: flood(i, (r) => junction[r], nodes.length, nodeOf), segs: new Set() })
  for (const nd of nodes) for (const q of nd.px) {
    const x = q % w, y = (q - x) / w
    for (const [dx, dy] of NB8) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && segOf[Y * w + X] >= 0) nd.segs.add(segOf[Y * w + X]) }
  }
  // Zusammenhängende Teile der Druckform und Gruppen sich berührender geschriebener Striche einander zuordnen
  // (eins zu eins, nach dem Anspruch aus dem Transport). Ein Teil, der zu einem einzelnen Strich gehört, geht ganz an
  // ihn; sonst entscheiden die Äste innerhalb der Gruppe.
  const compOf = new Int32Array(w * h).fill(-1)
  const comps = []
  for (let i = 0; i < w * h; i++) if (mask[i] && compOf[i] < 0) comps.push({ px: flood(i, (r) => mask[r], comps.length, compOf) })
  const parent = Array.from({ length: N }, (_, k) => k)
  const find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])))
  for (let p1 = 0; p1 < N; p1++) for (let p2 = p1 + 1; p2 < N; p2++) {
    const A1 = strokeAlphas[p1], A2 = strokeAlphas[p2]
    let touch = false
    for (let i = 0; i < w * h && !touch; i++) if (A1[i] > 0.3 && A2[i] > 0.3) touch = true
    if (touch) parent[find(p1)] = find(p2)
  }
  const groupIds = [...new Set(Array.from({ length: N }, (_, k) => find(k)))]
  const groups = groupIds.map((r) => Array.from({ length: N }, (_, k) => k).filter((k) => find(k) === r))
  const Q = groups.map(() => new Float64Array(comps.length))
  for (const [i, c] of claim) {
    const ci = compOf[i]
    if (ci < 0) continue
    groups.forEach((g, gi) => { for (const k of g) Q[gi][ci] += c[k] })
  }
  const rowSum = Q.map((r) => r.reduce((a, b) => a + b, 0))
  const colSum = comps.map((_, ci) => Q.reduce((a, r) => a + r[ci], 0))
  // beste Eins-zu-eins-Zuordnung (ungarische Methode); nur Paare mit Anspruch zählen
  const G = groups.length, C = comps.length, n = Math.max(G, C)
  const cost = Array.from({ length: n }, (_, gi) => Array.from({ length: n }, (_, ci) => {
    if (gi >= G || ci >= C || !(Q[gi][ci] > 0)) return 0
    return -(Q[gi][ci] / rowSum[gi] + Q[gi][ci] / colSum[ci])
  }))
  const match = hungarian(cost)
  const compCand = new Map()
  match.forEach((ci, gi) => { if (gi < G && ci < C && cost[gi][ci] < -0.3) compCand.set(ci, groups[gi]) })
  // eine Gruppe ohne eigenes Teil (in der Druckform mit einem Nachbarn verschmolzen) darf im Teil mitbieten, auf das
  // sie den größten Anspruch hat
  const matchedG = new Set([...compCand.values()])
  groups.forEach((g, gi) => {
    if (matchedG.has(g)) return
    let best = -1
    for (let ci = 0; ci < C; ci++) if (Q[gi][ci] > 0 && (best < 0 || Q[gi][ci] > Q[gi][best])) best = ci
    if (best >= 0 && compCand.has(best)) compCand.set(best, [...compCand.get(best), ...g])
  })
  for (const sg of segs) {
    const acc = new Float64Array(N)
    for (const q of sg.px) { const c = claim.get(q); if (c) for (let k = 0; k < N; k++) acc[k] += c[k] }
    const cand = compCand.get(compOf[sg.px[0]])
    let best = -1
    for (let k = 0; k < N; k++) {
      if (cand && !cand.includes(k)) continue
      if (best < 0 || acc[k] > acc[best]) best = k
    }
    if (cand && cand.length === 1) best = cand[0]
    sg.label = best >= 0 && (acc[best] > 0 || (cand && cand.length === 1)) ? best : -1
    sg.acc = acc
    sg.nodes = []
  }
  nodes.forEach((nd, ni) => nd.segs.forEach((si) => segs[si].nodes.push(ni)))
  // kurze Sporne (Serifen der Song-Schrift) gehören zum längsten Ast an ihrer Kreuzung
  const minLen = 0.05 * w
  for (const sg of segs) {
    if (sg.px.length >= minLen || sg.nodes.length !== 1) continue
    let best = null
    for (const si of nodes[sg.nodes[0]].segs) { const o = segs[si]; if (o !== sg && o.px.length >= minLen && (!best || o.px.length > best.px.length)) best = o }
    if (best && best.label >= 0) sg.label = best.label
  }
  // kein Strich geht leer aus: ein Strich ohne Ast bekommt den Ast, auf den er am meisten Anspruch hat, sofern dessen
  // Besitzer noch einen anderen behält
  const owned = new Int32Array(N)
  for (const sg of segs) if (sg.label >= 0 && sg.px.length >= minLen / 2) owned[sg.label]++
  for (let k = 0; k < N; k++) {
    if (owned[k]) continue
    let pick = null
    for (const sg of segs) {
      if (sg.px.length < minLen / 2 || sg.label < 0 || owned[sg.label] < 2) continue
      if (!pick || sg.acc[k] > pick.acc[k]) pick = sg
    }
    if (pick && pick.acc[k] > 0) { owned[pick.label]--; pick.label = k; owned[k]++ }
  }
  // ein Strich besteht aus zusammenhängenden Ästen: abgelegene Splitter gehen an den Nachbarast
  for (let k = 0; k < N; k++) {
    const mine = segs.filter((sg) => sg.label === k)
    if (mine.length < 2) continue
    const cl = new Map()
    let next = 0
    for (const sg of mine) {
      if (cl.has(sg)) continue
      const st = [sg]; cl.set(sg, next)
      while (st.length) {
        const a = st.pop()
        for (const ni of a.nodes) for (const si of nodes[ni].segs) { const o = segs[si]; if (o.label === k && !cl.has(o)) { cl.set(o, next); st.push(o) } }
      }
      next++
    }
    const len = new Float64Array(next)
    for (const [sg, c] of cl) len[c] += sg.px.length
    let main = 0
    for (let c = 1; c < next; c++) if (len[c] > len[main]) main = c
    for (const [sg, c] of cl) {
      if (c === main) continue
      let best = null
      for (const ni of sg.nodes) for (const si of nodes[ni].segs) { const o = segs[si]; if (o.label >= 0 && o.label !== k && (!best || o.px.length > best.px.length)) best = o }
      if (best) sg.label = best.label
    }
  }
  const seeds = Array.from({ length: N }, () => [])
  for (const sg of segs) if (sg.label >= 0) for (const q of sg.px) seeds[sg.label].push(q)
  // je Strich: Weg durch die Tinte (Chamfer-Abstand) von seinen Skelettpunkten
  const ink = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) ink[i] = print[i] > 0.02 ? 1 : 0
  const dist = seeds.map((list) => geodesic(list, ink, w, h))
  const out = Array.from({ length: N }, () => new Float32Array(w * h))
  for (let i = 0; i < w * h; i++) {
    if (!ink[i]) continue
    let m = Infinity
    for (let s = 0; s < N; s++) if (dist[s][i] < m) m = dist[s][i]
    if (!Number.isFinite(m)) continue
    for (let s = 0; s < N; s++) if (dist[s][i] <= m + share) out[s][i] = print[i]
  }
  return { parts: out, seeds, skeleton: sk }
}

/** Abstand innerhalb der Maske von den Startpixeln (Chamfer 1/√2, Dijkstra mit einfacher Warteschlange) */
function geodesic(start, mask, w, h) {
  const d = new Float32Array(w * h).fill(Infinity)
  if (!start.length) return d
  // Eimer-Warteschlange mit Auflösung 0,5 px
  const buckets = []
  const push = (i, v) => { const k = Math.round(v * 2); (buckets[k] ??= []).push(i) }
  for (const i of start) { d[i] = 0; push(i, 0) }
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]
  for (let k = 0; k < buckets.length; k++) {
    const list = buckets[k]
    if (!list) continue
    for (let q = 0; q < list.length; q++) {
      const i = list[q]
      const di = d[i]
      if (Math.round(di * 2) !== k) continue
      const x = i % w, y = (i - x) / w
      for (const [dx, dy, c] of nb) {
        const X = x + dx, Y = y + dy
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue
        const r = Y * w + X
        if (!mask[r]) continue
        const nd = di + c
        if (nd < d[r] - 1e-6) { d[r] = nd; push(r, nd) }
      }
    }
  }
  return d
}

/** ungarische Methode: zu jeder Zeile die Spalte, Summe der Kosten minimal (quadratische Matrix) */
function hungarian(a) {
  const n = a.length
  const u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = new Float64Array(n + 1).fill(Infinity), used = new Uint8Array(n + 1)
    do {
      used[j0] = 1
      const i0 = p[j0]
      let delta = Infinity, j1 = 0
      for (let j = 1; j <= n; j++) if (!used[j]) {
        const cur = a[i0 - 1][j - 1] - u[i0] - v[j]
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0 }
        if (minv[j] < delta) { delta = minv[j]; j1 = j }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta } else minv[j] -= delta
      j0 = j1
    } while (p[j0] !== 0)
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1 } while (j0)
  }
  const res = new Array(n)
  for (let j = 1; j <= n; j++) if (p[j]) res[p[j] - 1] = j - 1
  return res
}

/**
 * Mittellinie eines Teils der Druckform als geordnete Punktfolge: längster Weg durch seine Skelettpixel (und
 * angrenzende Kreuzungspixel), zweimal Breitensuche.
 */
export function skeletonPath(seeds, skeleton, w, h) {
  if (!seeds.length) return []
  const inSet = new Uint8Array(w * h)
  for (const i of seeds) inSet[i] = 1
  // Kreuzungspixel neben eigenen Pixeln dazunehmen, damit Äste über Kreuzungen zusammenhängen
  for (const i of seeds) {
    const x = i % w, y = (i - x) / w
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy
      if (X >= 0 && Y >= 0 && X < w && Y < h && skeleton[Y * w + X]) inSet[Y * w + X] = inSet[Y * w + X] || 2
    }
  }
  const bfs = (start) => {
    const prev = new Map([[start, -1]])
    const q = [start]
    let last = start
    for (let k = 0; k < q.length; k++) {
      const i = q[k]; last = i
      const x = i % w, y = (i - x) / w
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy
        if ((dx || dy) && X >= 0 && Y >= 0 && X < w && Y < h) { const r = Y * w + X; if (inSet[r] && !prev.has(r)) { prev.set(r, i); q.push(r) } }
      }
    }
    return { last, prev }
  }
  // größte zusammenhängende Gruppe der eigenen Pixel
  let best = null
  const seen = new Set()
  for (const sd of seeds) {
    if (seen.has(sd)) continue
    const r = bfs(sd)
    for (const k of r.prev.keys()) seen.add(k)
    if (!best || r.prev.size > best.prev.size) best = { start: sd, ...r }
  }
  const a = bfs(best.start).last
  const { last: b, prev } = bfs(a)
  const path = []
  for (let i = b; i !== -1; i = prev.get(i)) path.push([i % w, Math.floor(i / w)])
  return path
}

/** Punktfolge nach Bogenlänge gleichmäßig auf K Punkte bringen */
export function resample(pts, K) {
  if (pts.length === 1) return Array.from({ length: K }, () => [pts[0][0], pts[0][1]])
  const L = [0]
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const tot = L[L.length - 1] || 1
  const out = []
  let j = 0
  for (let k = 0; k < K; k++) {
    const s = (k / (K - 1)) * tot
    while (j < pts.length - 2 && L[j + 1] < s) j++
    const f = (s - L[j]) / (L[j + 1] - L[j] || 1)
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f])
  }
  return out
}

/** gleitender Mittelwert über eine Punktfolge (Treppen des Pixel-Skeletts glätten), Enden bleiben */
export function smoothPath(pts, r = 2) {
  return pts.map((p, i) => {
    if (i < r || i >= pts.length - r) return p
    let x = 0, y = 0
    for (let k = -r; k <= r; k++) { x += pts[i + k][0]; y += pts[i + k][1] }
    return [x / (2 * r + 1), y / (2 * r + 1)]
  })
}

/**
 * Abstandsfeld eines Pinselzugs: Kette von Kapseln mit Radius je Punkt (zwischen zwei Punkten linear). Schreibt das
 * Minimum in `out` (w·h) im Rechteck rect = [x0, y0, x1, y1].
 */
export function sweepField(pts, rad, rect, w, out) {
  const [X0, Y0, X1, Y1] = rect
  const n = pts.length
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    let best = Infinity
    for (let k = 0; k + 1 < n; k++) {
      const ax = pts[k][0], ay = pts[k][1], bx = pts[k + 1][0], by = pts[k + 1][1]
      const vx = bx - ax, vy = by - ay
      const l2 = vx * vx + vy * vy
      let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const dx = x - ax - vx * t, dy = y - ay - vy * t
      const d = Math.sqrt(dx * dx + dy * dy) - (rad[k] + (rad[k + 1] - rad[k]) * t)
      if (d < best) best = d
    }
    const o = y * w + x
    if (best < out[o]) out[o] = best
  }
  return out
}

/**
 * Mittellinie eines Teils der Druckform in der Reihenfolge des geschriebenen Strichs: Jedes Skelettpixel des Teils
 * zählt zum nächsten Punkt der (auf den Teil verschobenen) Mittellinie aus den Strichdaten; je Punkt der Mittelwert,
 * Lücken dazwischen linear. So folgt die Linie dem Strich auch dann, wenn sein Skelett an Kreuzungen zerfällt.
 */
export function orderedCenterline(med, seeds, w) {
  const K = med.length
  if (!seeds.length) return null
  let mx = 0, my = 0, sx = 0, sy = 0
  for (const [x, y] of med) { mx += x; my += y }
  mx /= K; my /= K
  for (const i of seeds) { sx += i % w; sy += Math.floor(i / w) }
  sx /= seeds.length; sy /= seeds.length
  const ox = sx - mx, oy = sy - my
  const acc = Array.from({ length: K }, () => [0, 0, 0])
  for (const i of seeds) {
    const x = i % w, y = Math.floor(i / w)
    let best = 0, bd = Infinity
    for (let k = 0; k < K; k++) { const d = (med[k][0] + ox - x) ** 2 + (med[k][1] + oy - y) ** 2; if (d < bd) { bd = d; best = k } }
    acc[best][0] += x; acc[best][1] += y; acc[best][2]++
  }
  const have = []
  for (let k = 0; k < K; k++) if (acc[k][2]) have.push(k)
  if (!have.length) return null
  const out = []
  for (let k = 0; k < K; k++) {
    if (acc[k][2]) { out.push([acc[k][0] / acc[k][2], acc[k][1] / acc[k][2]]); continue }
    let a = -1, b = -1
    for (const h of have) { if (h < k) a = h; if (h > k && b < 0) b = h }
    if (a < 0) out.push([acc[b][0] / acc[b][2], acc[b][1] / acc[b][2]])
    else if (b < 0) out.push([acc[a][0] / acc[a][2], acc[a][1] / acc[a][2]])
    else {
      const f = (k - a) / (b - a)
      out.push([acc[a][0] / acc[a][2] + (acc[b][0] / acc[b][2] - acc[a][0] / acc[a][2]) * f, acc[a][1] / acc[a][2] + (acc[b][1] / acc[b][2] - acc[a][1] / acc[a][2]) * f])
    }
  }
  // doppelte Punkte am Rand weg, glätten
  const dedup = out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.01)
  return dedup
}

/**
 * Morph entlang der Mittellinie: Jeder Pixel wird in Koordinaten des Strichs ausgedrückt (Stelle s auf der Mittellinie,
 * Abstand n quer dazu, über die Enden hinaus a längs). Die Form an dieser Stelle ist die Mischung aus geschriebener und
 * gedruckter Form an derselben Stelle ihres Strichs. Die Mittellinie selbst wandert von der geschriebenen zur
 * gedruckten. So bleibt alles am Strich: ein Serif wächst am Ende heraus, eine Verdickung schwillt an ihrem Platz an.
 * b: { wp, pp (je K Punkte), dW, dP (Felder w·h), rect }; g: Anteil des Weges, e: Anteil der Form.
 */
export function fieldSkeletal(b, w, h, g, e, out) {
  const { wp, pp, dW, dP, rect } = b
  const K = wp.length
  const cp = wp.map((q, k) => [q[0] + (pp[k][0] - q[0]) * g, q[1] + (pp[k][1] - q[1]) * g])
  const frame = (P) => {
    const T = [], L = [0]
    for (let k = 0; k + 1 < K; k++) {
      const dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1]
      const l = Math.hypot(dx, dy) || 1e-6
      T.push([dx / l, dy / l])
      L.push(L[k] + l)
    }
    // Enden: Richtung über mehrere Punkte, sonst zeigt ein winziges Endstück irgendwohin
    const chord = (i, j) => { const dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], l = Math.hypot(dx, dy) || 1e-6; return [dx / l, dy / l] }
    const m = Math.min(4, K - 1)
    T[0] = chord(0, m)
    T[K - 2] = chord(K - 1 - m, K - 1)
    return { T, L }
  }
  const fc = frame(cp), fw = frame(wp), fp = frame(pp)
  const at = (P, F, k, u, n, a) => {
    // Punkt auf Linie P im Segment k bei Anteil u, quer n, längs a
    const t = F.T[k]
    const x = P[k][0] + (P[k + 1][0] - P[k][0]) * u + t[0] * a - t[1] * n
    const y = P[k][1] + (P[k + 1][1] - P[k][1]) * u + t[1] * a + t[0] * n
    return [x, y]
  }
  const [X0, Y0, X1, Y1] = rect
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    let bd = Infinity, bk = 0, bu = 0
    for (let k = 0; k + 1 < K; k++) {
      const ax = cp[k][0], ay = cp[k][1]
      const vx = cp[k + 1][0] - ax, vy = cp[k + 1][1] - ay
      const l2 = vx * vx + vy * vy
      let u = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0
      u = u < 0 ? 0 : u > 1 ? 1 : u
      const dx = x - ax - vx * u, dy = y - ay - vy * u
      const d = dx * dx + dy * dy
      if (d < bd) { bd = d; bk = k; bu = u }
    }
    if (bd > b.reach * b.reach) continue
    const t = fc.T[bk]
    const px = cp[bk][0] + (cp[bk + 1][0] - cp[bk][0]) * bu, py = cp[bk][1] + (cp[bk + 1][1] - cp[bk][1]) * bu
    const rx = x - px, ry = y - py
    let n = -t[1] * rx + t[0] * ry
    let a = 0
    if ((bk === 0 && bu === 0) || (bk === K - 2 && bu === 1)) { a = t[0] * rx + t[1] * ry; n = -t[1] * rx + t[0] * ry }
    // dieselbe Stelle (Anteil der Bogenlänge) auf beiden Linien
    const s = (fc.L[bk] + (fc.L[bk + 1] - fc.L[bk]) * bu) / (fc.L[K - 1] || 1)
    const loc = (P, F) => {
      const target = s * F.L[K - 1]
      let k = 0
      while (k < K - 2 && F.L[k + 1] < target) k++
      const u = (target - F.L[k]) / (F.L[k + 1] - F.L[k] || 1)
      return at(P, F, k, Math.max(0, Math.min(1, u)), n, a)
    }
    const [wx, wy] = loc(wp, fw)
    const [qx, qy] = loc(pp, fp)
    const va = sampleField(dW, w, h, wx, wy)
    const vb = sampleField(dP, w, h, qx, qy)
    const v = va + (vb - va) * e
    const o = y * w + x
    if (v < out[o]) out[o] = v
  }
  return out
}

export function sampleField(f, w, h, x, y) {
  return sample(f, w, h, x, y)
}

/**
 * Felder für „wächst aus sich heraus“: das geschriebene Feld in die Lage der Druckform zurückgeholt (A, über das
 * Verschiebungsfeld) und das gedruckte (B). Wo die Druckform Tinte hat, die geschriebene aber nicht, zählt für A der
 * Weg durch die Tinte vom geschriebenen Strich aus, nicht die Luftlinie: Ein solches Stück erscheint dann nicht als
 * Insel in seiner Mitte, sondern wächst vom Strich aus heraus. Umgekehrt zieht sich überzählige geschriebene Tinte zum
 * Strich hin zurück.
 */
let GROW_LINK = 1.5
export function setGrowLink(v) { GROW_LINK = v }
export function growFields(dW, dP, reg, rect, w, h) {
  const { g, vx, vy, x0: rx, y0: ry, size } = reg
  const sc = g / size
  const A = new Float32Array(w * h).fill(64)
  const B = new Float32Array(w * h).fill(64)
  const [X0, Y0, X1, Y1] = rect
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const gx = (x - rx + 0.5) * sc - 0.5, gy = (y - ry + 0.5) * sc - 0.5
    const ux = sample(vx, g, g, gx, gy), uy = sample(vy, g, g, gx, gy)
    A[y * w + x] = sample(dW, w, h, x + ux, y + uy)
    B[y * w + x] = dP[y * w + x]
  }
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) mask[i] = A[i] < GROW_LINK || B[i] < GROW_LINK ? 1 : 0
  const seedA = [], seedB = []
  for (let i = 0; i < w * h; i++) { if (A[i] < 0) seedA.push(i); if (B[i] < 0) seedB.push(i) }
  const gA = geodesic(seedA, mask, w, h)
  const gB = geodesic(seedB, mask, w, h)
  for (let i = 0; i < w * h; i++) {
    if (B[i] < 0 && A[i] >= 0 && Number.isFinite(gA[i])) A[i] = Math.max(A[i], gA[i])
    if (A[i] < 0 && B[i] >= 0 && Number.isFinite(gB[i])) B[i] = Math.max(B[i], gB[i])
  }
  return { A, B }
}

/** wie fieldStrokes, aber mit den Feldern aus growFields (in der Lage der Druckform) */
export function fieldGrow(parts, w, h, warp, mix, out) {
  out.fill(64)
  parts.forEach((pt, s) => {
    const { A, B, reg } = pt
    const { g, vx, vy, x0: rx, y0: ry, size } = reg
    const sc = g / size
    const wp = warp(s), t = mix(s)
    const [X0, Y0, X1, Y1] = pt.rect
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      let gx = (x - rx + 0.5) * sc - 0.5, gy = (y - ry + 0.5) * sc - 0.5
      let ux = sample(vx, g, g, gx, gy), uy = sample(vy, g, g, gx, gy)
      const bx = x - (1 - wp) * ux, by = y - (1 - wp) * uy
      gx = (bx - rx + 0.5) * sc - 0.5; gy = (by - ry + 0.5) * sc - 0.5
      ux = sample(vx, g, g, gx, gy); uy = sample(vy, g, g, gx, gy)
      const px = x - (1 - wp) * ux, py = y - (1 - wp) * uy
      const a = sample(A, w, h, px, py)
      const b = sample(B, w, h, px, py)
      const v = a + (b - a) * t
      const o = y * w + x
      if (v < out[o]) out[o] = v
    }
  })
  return out
}

/**
 * Glattes Verschiebungsfeld aus Punktpaaren (Thin-Plate-Spline, geglättet mit lambda): src (Druckform) → dst
 * (geschrieben). Gleiche Form wie registerRegion ({ g, vx, vy, x0, y0, size }), damit growFields/fieldGrow es nehmen.
 * Anders als die Demons-Registrierung folgt es der Reihenfolge entlang des Strichs: Punkt k der Druck-Mittellinie
 * gehört zu Punkt k der geschriebenen, der Strich verformt sich also als Ganzes, statt sich Stück für Stück an die
 * nächstgelegene Tinte zu hängen.
 */
export function tpsRegion(src, dst, x0, y0, size, { g = 32, lambda = 0.002 } = {}) {
  const n = src.length
  const sc = 1 / size
  const P = src.map(([x, y]) => [(x - x0) * sc, (y - y0) * sc])
  const phi = (r2) => (r2 > 1e-12 ? 0.5 * r2 * Math.log(r2) : 0)
  const N = n + 3
  const solve = (rhs) => {
    const A = Array.from({ length: N }, () => new Float64Array(N + 1))
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1]
        A[i][j] = phi(dx * dx + dy * dy) + (i === j ? lambda : 0)
      }
      A[i][n] = 1; A[i][n + 1] = P[i][0]; A[i][n + 2] = P[i][1]
      A[n][i] = 1; A[n + 1][i] = P[i][0]; A[n + 2][i] = P[i][1]
      A[i][N] = rhs[i]
    }
    for (let c = 0; c < N; c++) {
      let piv = c
      for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r
      ;[A[c], A[piv]] = [A[piv], A[c]]
      const d = A[c][c]
      if (Math.abs(d) < 1e-12) continue
      for (let r = 0; r < N; r++) {
        if (r === c) continue
        const f = A[r][c] / d
        if (f) for (let k = c; k <= N; k++) A[r][k] -= f * A[c][k]
      }
    }
    return A.map((row, i) => (Math.abs(row[i]) < 1e-12 ? 0 : row[N] / row[i]))
  }
  const cx = solve(dst.map(([x], i) => (x - src[i][0]) * sc))
  const cy = solve(dst.map(([, y], i) => (y - src[i][1]) * sc))
  const vx = new Float32Array(g * g), vy = new Float32Array(g * g)
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
    const px = (i + 0.5) / g, py = (j + 0.5) / g
    let ax = cx[n] + cx[n + 1] * px + cx[n + 2] * py
    let ay = cy[n] + cy[n + 1] * px + cy[n + 2] * py
    for (let k = 0; k < n; k++) {
      const dx = px - P[k][0], dy = py - P[k][1], f = phi(dx * dx + dy * dy)
      ax += cx[k] * f; ay += cy[k] * f
    }
    vx[j * g + i] = ax * size; vy[j * g + i] = ay * size
  }
  return { g, vx, vy, x0, y0, size }
}
