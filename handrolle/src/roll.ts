// Handrolle: Rechnung zum Auf- und Einrollen einer quer liegenden Schriftrolle (aus Momozì 2, lib/path/roll.ts).
// Ohne DOM, damit sie sich testen und übertragen lässt; die Darstellung steht in draw.ts und bundle.css.

/** Scrollstand, der den Punkt `x` des Papiers in die Mitte der sichtbaren Breite holt */
export function centerOn(x: number, view: number, offset: number): number {
  return Math.max(0, Math.round(offset + x - view / 2))
}

/** weich anfahren und abbremsen (0 bis 1), Standard beim Einrollen am Ende einer Einheit */
export function easeInOut(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2
}

/** Breite des Stabs am Ende des Papiers */
export const ROD_W = 16
/** halbe Stabbreite: Um die Mitte des Stabs liegt das eingerollte Papier */
export const ROD_R = ROD_W / 2
/** so dick (px, über den Stab hinaus) liegt das Papier um den Stab, solange die Rolle ganz zu ist */
export const BUNDLE_T = 7
/** auf den letzten so vielen px Papier geht das Bündel in den blanken Stab über */
export const BUNDLE_FADE = 40
/** Beim Aufrollen beginnt der Stab so weit (px) im Bild, damit man die geschlossene Rolle sieht */
const ROLL_INSET = 10
/** so weit hinter dem Bildrand ist das Bündel samt Schatten ganz verschwunden */
const ROLL_OUT = ROD_R + BUNDLE_T + 18
/**
 * Läuft das Papier über den Bildrand hinaus, rollt der Stab so weit (Anteil der sichtbaren Breite) weiter, als ob er
 * dort ausliefe: Er verlässt das Bild also noch in Fahrt, statt am Rand abzubremsen
 */
const ROLL_RUN = 1.5
/** Dauer einer Rollbewegung über `d` px: wächst mit der Wurzel des Wegs (wie ein Wurf), damit kurze Wege nicht kriechen */
const ROLL_MS_K = 50

/**
 * Halbmesser des eingerollten Papiers um die Stabmitte, wenn die Kante des Papiers bei `edge` (px vom Anfang) steht:
 * ganz zu am dicksten, offen nur noch der Stab. Mit der Wurzel des Rests, wie bei einer echten Rolle (Fläche ∝ Länge).
 */
export function bundleRadius(edge: number, width: number): number {
  const rest = width > ROD_W ? Math.min(1, Math.max(0, (width - edge) / (width - ROD_W))) : 0
  return ROD_R + BUNDLE_T * Math.sqrt(rest)
}

/** Deckkraft des Bündels: auf den letzten BUNDLE_FADE px wickelt sich die letzte Lage ab und gibt den Stab frei */
export function bundleOpacity(edge: number, width: number): number {
  return Math.min(1, Math.max(0, (width - edge) / BUNDLE_FADE))
}

/**
 * Verlauf einer Rollbewegung (0 bis 1): Der Stab wird angeschoben, nimmt Fahrt auf und läuft lang und weich aus
 * (cubic-bezier(0.45, 0, 0.2, 1))
 */
export function rollEase(t: number): number {
  return cubicBezier(0.45, 0, 0.2, 1, t)
}

/** Wert einer CSS-Kurve cubic-bezier(x1, y1, x2, y2) bei `t` */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number): number {
  const c = Math.min(1, Math.max(0, t))
  if (c === 0 || c === 1) return c
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  // s zu x = c suchen (Halbierung, auf 1e-6 genau)
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (at(x1, x2, mid) < c) lo = mid
    else hi = mid
  }
  return at(y1, y2, (lo + hi) / 2)
}

/** eine Rollbewegung: Kante des Papiers von `from` nach `to` (px vom Anfang der Rolle) */
export interface RollPlan {
  from: number
  to: number
  /** Dauer des ganzen Wegs von `from` bis `to` (ms) */
  ms: number
  /**
   * Anteil der Dauer (0 bis 1), nach dem man nichts mehr sieht, weil das Bündel aus dem Bild gerollt ist: Dort endet
   * die Bewegung, und die Rolle liegt offen. 1, wenn das Ende des Papiers im Bild liegt.
   */
  stop: number
}

/**
 * Aufrollen nur dort, wo man es sieht: Das Bild steht schon an seinem Ziel (linker Rand bei `left` px auf dem Papier,
 * `view` px breit). Die geschlossene Rolle liegt am linken Bildrand (oder am Anfang des Papiers, wenn der im Bild ist)
 * und rollt nach rechts auf, bis das Papier endet oder das Bündel aus dem Bild ist. Was links und rechts außerhalb liegt,
 * gilt als schon offen. So dauert das Aufrollen auf jedem Bildschirm etwa gleich lange und nichts rast vorbei.
 */
export function unrollPlan(width: number, left: number, view: number): RollPlan {
  const from = Math.min(width, Math.max(ROD_W, left + ROD_W + ROLL_INSET))
  const out = left + view + ROLL_OUT
  const ends = width <= out
  const to = ends ? width : Math.min(width, Math.max(out, left + view * ROLL_RUN))
  const d = Math.max(0, to - from)
  const ms = Math.round(ROLL_MS_K * Math.sqrt(d))
  if (ends || d === 0) return { from, to, ms, stop: 1 }
  const need = (out - from) / d
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (rollEase(mid) < need) lo = mid
    else hi = mid
  }
  return { from, to, ms, stop: hi }
}

/**
 * Einrollen nur dort, wo man es sieht: Der Stab kommt vom rechten Bildrand (oder vom Ende des Papiers, wenn es im Bild
 * liegt) und rollt bis an den linken Bildrand (oder den Anfang des Papiers); Dauer wie beim Aufrollen über den Weg.
 */
export function rollUpPlan(width: number, left: number, view: number): RollPlan {
  const from = Math.min(width, left + view + ROLL_OUT)
  const to = Math.min(from, Math.max(ROD_W, left + ROD_W + ROLL_INSET))
  return { from, to, ms: Math.round(ROLL_MS_K * Math.sqrt(Math.max(0, from - to))), stop: 1 }
}
