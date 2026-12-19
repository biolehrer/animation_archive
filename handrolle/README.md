# Handrolle

Eine quer liegende Schriftrolle (Lernpfad in Momozì 2) rollt auf und ein. Die geschlossene Rolle liegt am linken Bildrand und rollt nach rechts durch den sichtbaren Ausschnitt auf. Um den Stab liegt das noch eingerollte Papier als Zylinder, der beim Abrollen dünner wird. Beim Wechsel zu einer anderen Rolle rollt die offene erst zügig ein.

Filme: [Handy](filme/handy-vorher-neu.mp4), [iPad](filme/ipad-vorher-neu.mp4), jeweils links die alte Fassung und rechts die neue.

## Wie es funktioniert

- **Nur rollen, was man sieht** (`unrollPlan`, `rollUpPlan`): Das Bild steht gleich an seinem Ziel. Was links und rechts außerhalb liegt, gilt als schon offen. Der Stab startet am linken Bildrand (oder am Anfang des Papiers, wenn der im Bild ist) und läuft, bis das Papier endet oder das Bündel aus dem Bild ist. Nichts scrollt mit.
- **Ausrollen ins Off:** Geht das Papier über den Rand hinaus, wird die Bewegung auf ein gedachtes Ziel bei 1,5 Bildbreiten gerechnet und abgebrochen, sobald das Bündel aus dem Bild ist (`stop`). Der Stab verlässt das Bild also noch in Fahrt, statt am Rand abzubremsen.
- **Dauer** = 50 · √(Weg in px) ms. Damit dauert es auf jedem Bildschirm ähnlich lange (Handy etwa 0,55 s, iPad etwa 0,75 s) und hängt nicht von der Länge der Rolle ab.
- **Verlauf** `rollEase` = cubic-bezier(0.45, 0, 0.2, 1): angeschoben, Fahrt aufnehmen, lang auslaufen.
- **Papierbündel** (`bundle.css`): Ein Zylinder um die Stabmitte mit dem Halbmesser 8 + 7 · √(Rest) px, denn bei einer echten Rolle wächst die Querschnittsfläche mit der Länge. Darauf liegen Randstreifen oben und unten, ein Glanz, Fasern, die mit dem gerollten Weg mitlaufen, und ein Schatten nach links. Auf den letzten 40 px blendet das Bündel aus und gibt den Stab frei. Die Knäufe des Stabs schauen oben und unten heraus.
- **Beschnitt** per `clip-path`-Polygon: Das Papier endet unter dem Bündel. Über und unter dem Papier bleibt Luft für die Stabenden.

## Abgestimmte Werte

| Wert | | |
|---|---|---|
| `ROLL_MS_K` | 50 | erst 68, Bio fand es „etwas zu slow“ |
| `ROLL_RUN` | 1,5 | gedachtes Ziel, wenn das Papier über den Rand läuft |
| `BUNDLE_T` | 7 px | Dicke über den Stab hinaus bei ganz geschlossener Rolle |
| `BUNDLE_FADE` | 40 px | letzte Lage wickelt sich ab |
| `ROLL_INSET` | 10 px | so weit im Bild beginnt die geschlossene Rolle |
| Wechsel von Hand | 0,5 × Dauer, `rollAwayEase` | alte Rolle rollt zügig und schneller werdend ein |
| Stufenwechsel | 0,75 ×, easeInSine | läuft ungebremst in den Anschlag, Rückstoß schiebt die Seite 36 px |
| Abschluss einer Einheit | 1,3 × | feierlicher |

## Verworfen

- **Erste Fassung:** Der Stab fuhr in fester Zeit (0,7 s) über die ganze Papierbreite (oft über 2000 px), und das Bild scrollte mit, sodass der Stab bei 80 % der Breite blieb. Auf dem iPad wirkte das ruhig, am Handy querte der Stab den Bildschirm in etwa 60 ms und die Landschaft raste vorbei.
- **Feder als Verlauf, gestaucht auf eine feste Dauer:** zu viel Tempo am Anfang. Eine kritisch gedämpfte Feder erreicht ihr höchstes Tempo nach etwa 13 % der Zeit.

## Stolperfallen

- Zuerst das Bild an sein Ziel stellen und erst danach den Plan rechnen, denn der Plan hängt vom sichtbaren Ausschnitt ab.
- Den ersten Stand sofort zeichnen (`rollPlay`), nicht erst im ersten Animationsbild. Sonst kann für ein Bild die offene neue Rolle zu sehen sein.
- Der Beschnitt muss 1 px innerhalb des Bündels liegen, sonst blitzt an dessen Kante Papier durch.
- Die Stationen auf dem Papier haben eigene z-Indizes (bis 4). Das Bündel liegt darüber (5), sonst schauen Beschriftungen heraus.
- Werden Klassen per `classList` gesetzt, entfernt Svelte die passenden Regeln als „unbenutzt“. In Svelte deshalb `.paper:global(.rolling) .bundle` schreiben.
- Zum Filmen die Uhr der Seite anhalten und Bild für Bild weiterstellen (Playwright `clock.install`, `pauseAt`, `runFor`). Eine Echtzeitaufnahme ruckelt auf schwachen Rechnern.

## Übertragen

`src/roll.ts` ist reine Rechnung und lässt sich in jede Sprache übertragen. `src/draw.ts` zeigt die Darstellung ohne Framework: Ein `strip` scrollt waagerecht, das `.paper` darin ist so breit wie die Rolle, `.rod.end` und `.bundle` werden per `--rod-dx` verschoben. In Momozì 2 steht derselbe Code in `views/Path.svelte` (`drawRoll`, `rollPlay`, `unroll`, `rollUp`, `switchTo`).
