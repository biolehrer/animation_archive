// Handrolle: Darstellung ohne Framework (in Momozì 2 steht dasselbe in views/Path.svelte). Erwartet ein Papier-Element
// `.paper` (position: relative, Breite = Papierbreite) in einem waagerecht scrollenden `strip`, darin `.rod.end` (der
// Stab am Ende, left: calc(100% - 16px)) und `.bundle` (bundle.css). `offset`: Abstand des Papiers vom Anfang der
// Scrollfläche.
import { ROD_R, bundleOpacity, bundleRadius, easeInOut, rollEase, rollUpPlan, unrollPlan, type RollPlan } from './roll'

/**
 * Beschnitt des Papiers: Es reicht bis unter das Bündel um den Stab (Mitte `edge` − ROD_R, Halbmesser `r`), der Rest
 * ist noch eingerollt. Oben und unten bleibt Luft für Stabenden, Knäufe und Schatten. 1 px innerhalb des Bündels, sonst
 * blitzt an seiner Kante ein Haar breit Papier durch.
 */
export function rollClip(edge: number, r: number): string {
  const side = edge - ROD_R + r - 1
  const cap = Math.max(edge + 4, side)
  const air = 'calc(100% + 40px)'
  return `polygon(-40px -40px, ${cap}px -40px, ${cap}px 0, ${side}px 0, ${side}px 100%, ${cap}px 100%, ${cap}px ${air}, -40px ${air})`
}

/** Zwischenstand zeichnen: Papierkante bei `edge`; `spin` (gerollter Weg) dreht die Fasern auf dem Bündel mit */
export function drawRoll(paper: HTMLElement, width: number, edge: number, spin: number): void {
  const r = bundleRadius(edge, width)
  paper.classList.add('rolling')
  paper.style.clipPath = rollClip(edge, r)
  paper.style.setProperty('--rod-dx', `${edge - width}px`)
  paper.style.setProperty('--bundle-r', `${r}px`)
  paper.style.setProperty('--bundle-o', String(bundleOpacity(edge, width)))
  paper.style.setProperty('--bundle-spin', `${spin}px`)
}

export function clearRoll(paper: HTMLElement): void {
  paper.classList.remove('rolling')
  paper.style.clipPath = ''
  for (const k of ['--rod-dx', '--bundle-r', '--bundle-o', '--bundle-spin']) paper.style.removeProperty(k)
}

/** Bewegung nach `plan`; der erste Stand wird sofort gezeichnet (kein Bild mit offener Rolle vor dem ersten Frame) */
export function rollPlay(paper: HTMLElement, width: number, plan: RollPlan, ease: (t: number) => number, slow = 1): Promise<void> {
  const { from, to, stop } = plan
  const ms = Math.max(1, Math.round(plan.ms * slow * stop))
  drawRoll(paper, width, from, 0)
  return new Promise((done) => {
    const t0 = performance.now()
    const f = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      const edge = from + (to - from) * ease(t * stop)
      drawRoll(paper, width, edge, edge - from)
      if (t < 1) requestAnimationFrame(f)
      else done()
    }
    requestAnimationFrame(f)
  })
}

/**
 * Aufrollen: erst das Bild an sein Ziel stellen (Punkt `focus` auf dem Papier in die Mitte), dann nur im sichtbaren
 * Ausschnitt aufrollen
 */
export async function unroll(strip: HTMLElement, paper: HTMLElement, width: number, focus: number, offset: number, slow = 1) {
  strip.scrollLeft = Math.max(0, Math.round(offset + focus - strip.clientWidth / 2))
  await rollPlay(paper, width, unrollPlan(width, strip.scrollLeft - offset, strip.clientWidth), rollEase, slow)
  clearRoll(paper)
}

/** Einrollen vom rechten Bildrand bis an den linken; die Rolle bleibt danach geschlossen liegen */
export function rollUp(strip: HTMLElement, paper: HTMLElement, width: number, offset: number, ease = easeInOut, slow = 1) {
  return rollPlay(paper, width, rollUpPlan(width, strip.scrollLeft - offset, strip.clientWidth), ease, slow)
}

/** Einrollen beim Wechsel von Hand: zügig und schneller werdend (mit slow = 0.5) */
export const rollAwayEase = (t: number) => t * t * (1.6 - 0.6 * t)
