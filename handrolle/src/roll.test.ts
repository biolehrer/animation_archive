import { describe, expect, it } from 'vitest'
import {
  BUNDLE_T,
  ROD_R,
  ROD_W,
  bundleOpacity,
  bundleRadius,
  cubicBezier,
  rollEase,
  rollUpPlan,
  unrollPlan,
} from './roll'

describe('Auf- und Einrollen', () => {
  it('folgt cubic-bezier: weich anfahren, lang auslaufen', () => {
    expect(cubicBezier(0, 0, 1, 1, 0.3)).toBeCloseTo(0.3, 4)
    expect(rollEase(0)).toBe(0)
    expect(rollEase(1)).toBe(1)
    expect(rollEase(0.1)).toBeLessThan(0.05)
    expect(rollEase(0.8)).toBeGreaterThan(0.95)
    for (let t = 0.05; t <= 1; t += 0.05) expect(rollEase(t)).toBeGreaterThanOrEqual(rollEase(t - 0.05))
  })

  it('wickelt das Papier dick um den Stab, solange viel zu ist, offen bleibt der Stab', () => {
    expect(bundleRadius(ROD_W, 2000)).toBe(ROD_R + BUNDLE_T)
    expect(bundleRadius(2000, 2000)).toBe(ROD_R)
    expect(bundleRadius(1000, 2000)).toBeGreaterThan(ROD_R + BUNDLE_T / 2)
    expect(bundleOpacity(1000, 2000)).toBe(1)
    expect(bundleOpacity(2000, 2000)).toBe(0)
  })

  it('rollt nur im sichtbaren Ausschnitt auf und hört auf, wenn das Bündel aus dem Bild ist', () => {
    // Handy, Bild mitten auf einer langen Rolle
    const p = unrollPlan(2000, 600, 390)
    expect(p.from).toBeGreaterThan(600)
    expect(p.from).toBeLessThan(640)
    expect(p.to).toBeGreaterThan(600 + 390)
    expect(p.stop).toBeGreaterThan(0.3)
    expect(p.stop).toBeLessThan(1)
    // am Ende der Bewegung ist das Bündel rechts aus dem Bild
    const edge = p.from + (p.to - p.from) * rollEase(p.stop)
    expect(edge - ROD_R - bundleRadius(edge, 2000)).toBeGreaterThan(600 + 390)
  })

  it('beginnt am Anfang des Papiers, wenn der im Bild ist, und endet am Ende des Papiers', () => {
    const start = unrollPlan(2000, -18, 390)
    expect(start.from).toBe(ROD_W)
    const short = unrollPlan(700, -18, 820)
    expect(short.to).toBe(700)
    expect(short.stop).toBe(1)
  })

  it('dauert auf Handy und iPad ähnlich lange, nicht nach der Länge der Rolle', () => {
    const phone = unrollPlan(2400, 600, 390)
    const pad = unrollPlan(2400, 600, 760)
    const ms = (p: { ms: number; stop: number }) => p.ms * p.stop
    expect(ms(phone)).toBeGreaterThan(500)
    expect(ms(pad)).toBeLessThan(ms(phone) * 1.8)
    expect(unrollPlan(5000, 600, 390).ms).toBe(phone.ms)
  })

  it('rollt vom rechten Bildrand bis an den linken ein', () => {
    const p = rollUpPlan(2000, 600, 390)
    expect(p.from).toBeGreaterThan(600 + 390)
    expect(p.to).toBeLessThan(640)
    expect(p.ms).toBeGreaterThan(0)
    expect(rollUpPlan(500, -18, 820).from).toBe(500)
  })

})
