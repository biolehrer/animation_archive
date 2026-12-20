# Fließendes Fenster

Ein Knopf verwandelt sich beim Tippen flüssig in sein Fenster und beim Schließen wieder zurück. Das Fenster fließt wie aus einer Flasche aus dem Knopf, sein Inhalt verformt sich mit und bleibt immer innerhalb der Form. Vorbild waren die Musik-App und Liquid Glass von Apple, allerdings ohne die Glas-Optik. In Momozì 2 nutzen das die Knöpfe der Kopfzeile (HSK, Serie, XP) und, als Variante „Glasstück“, die Zeilen von Listen (etwa Nachfragen in den Optionen).

Die Reihe, in der der Knopf sitzt, schwingt dabei mit. Das ist eine eigene Animation: [Wackelleiste](../wackelleiste/). Beide gehen ohne einander.

Der Code stammt aus Momozì 2 (Svelte 5, Stand 20.12.2026, PR #440) und wurde dort Bild für Bild abgestimmt. Er ist eine Vorlage zum Übertragen, kein fertiges Paket: `Popup.svelte` importiert noch Bausteine aus Momozì 2 (Icon, stylus), die man im neuen Projekt ersetzt oder weglässt.

Filme: [filme/handy.mp4](filme/handy.mp4) und [filme/ipad.mp4](filme/ipad.mp4), Variante für Listen: [filme/liste-handy.mp4](filme/liste-handy.mp4) und [filme/liste-ipad.mp4](filme/liste-ipad.mp4). Sie laufen mit 25 Bildern pro Sekunde, am Gerät läuft es flüssiger.

## Dateien

| Datei | Inhalt |
|---|---|
| `src/lib/motion.ts` | Federn: `spring(response, bounce)` liefert Dauer und Kurve, dazu `cssEase`, `still()` für „Bewegung reduzieren“ |
| `src/lib/morph.ts` | Rechnung ohne DOM: Flaschenform (`funnelShape`, `FLASK`), Umriss als SVG-Pfad (`funnelPath`), Übergabestellen (`fitIndex`, `shapeClosed`), Nachlauf (`follow`), Glasstück für Listen (`GLASS`, `funnelShapeFrom`), Tropfen-Trägheit (`inertia`, `stretchShape`), einfacher Morph für andere Fenster (`morphStart`, `morphAt`) |
| `src/lib/sheet-swipe.ts` | Fenster mit dem Finger wegziehen: wann ein Zug schließt, Endgeschwindigkeit |
| `src/components/Popup.svelte` | Ablauf im DOM: `funnel()`, `FOLD`, `trimmed()`, `come`/`go` (Svelte-Übergänge) |
| `src/lib/*.test.ts` | Tests der Rechnung (`npm install && npm test`) |

## So funktioniert es

1. Beim Öffnen und Schließen liegt über allem eine Ebene `div.genie` (fest positioniert, `inert`, gleicher z-index wie das Fenster). Darin liegen ein SVG mit der Form, ein zweiter Pfad für den Schatten, eine Kopie des Fensterinhalts und eine Kopie der Knopfbeschriftung. Das echte Fenster ist so lange unsichtbar.
2. Die Form ist ein Trichter bzw. eine Flasche (`funnelShape`): Oben ist sie so breit wie der Knopf, nach unten öffnet sie sich zum Fenster. Der Wert `closed` läuft von 1 (Knopf) bis 0 (Fenster). Beim Öffnen schwingt er leicht unter 0: Die Form wird dann etwas breiter und länger, die Oberkante bleibt. Ober- und Unterkante laufen mit eigenen Federn, die Unterkante weicher.
3. Der Inhalt wird in 32 waagerechte Bänder geschnitten (`clip-path: inset` je Band). Jedes Band wird so gestaucht und verschoben, dass es nie über die Form hinausragt. Die Breite je Band ist das Minimum aus sichtbarem Umriss und eigenem Umriss, abzüglich des Rands, der zum Ende hin auf 0 ausläuft.
4. **Alles wird im selben `requestAnimationFrame`-Schritt gezeichnet**: Form, Schatten, Bänder und Beschriftung. Die Werte sind vorher in 4-ms-Schritten berechnet. Die Uhr ist `currentTime` einer leeren Web Animation auf der Ebene, nicht `performance.now()`.
5. Übergabe ohne Überblenden: Beim Schließen endet die Ebene genau dann, wenn die Form dem Knopf auf 1 px gleicht (`fitIndex`), beim Öffnen, wenn die Form zur Ruhe gekommen ist (|Wert| ≤ 0,007). Das echte Fenster bzw. der Knopf wird schon 100 ms vorher unter der Ebene sichtbar, sonst fehlt am Handy ein Bild lang alles. Die Ebene verschwindet mit `display: none` und wird erst 300 ms später entfernt.
6. Die Beschriftung des Knopfs entsteht in der Form: Deckkraft über `ramp(whole, 0.8, 0.98)`, Größe 0,6 → 1. `whole` ist die geometrische Geschlossenheit (`shapeClosed`), nicht die Zeit. Die Farbe der Fläche mischt sich ab `whole` 0,5 vom Fenster zum Knopf.

## Variante Glasstück (Fenster aus Listenzeilen)

Abgestimmt am 19.12.2026 in elf Entwürfen. Eine breite Zeile, deren Fenster woanders steht, passt nicht zur Flasche: Die Form wurde lang gezogen und der Inhalt auf Zeilenbreite gezerrt.

1. **Form `GLASS`** statt `FLASK`: Kanten und Breiten laufen fast gleichmäßig, die vordere Kante ist nur ein wenig voraus. Steht das Fenster über der Zeile, wird gespiegelt gerechnet (`funnelShapeFrom`). Eckige Zeilen beginnen als abgerundetes Stück etwas innerhalb der Zeile (`lift`), wie eine markierte Zeile.
2. **Inhalt gedämpft gedehnt:** Wird die Form schmaler, folgt er ganz. Wird sie breiter, als er hoch ist, zieht er sich nur zum Teil mit: `sx = min(voll, sy · (voll/sy)^0.6)`. Ganz mitgezogen wirkte er zerrissen, gar nicht mitgezogen wie ein Bild, das nur kleiner wird.
3. **Trägheit wie ein Tropfen** (`inertia`, `stretchShape`): Die Dehnung folgt dem Tempo der Formmitte über eine Feder. Im Lauf wird die Form länger und schmaler. Gerade gedämpft (`INERTIA_STILL`) kommt sie ohne Zurückfedern zur Ruhe. Zum Knopf hin läuft das aus (`1 − ramp(whole, 0.8, 1)`), damit die Übergabe sitzt. Beim Öffnen übernimmt das Fenster erst, wenn auch die Dehnung ruht.
4. **Die Zeile ist fort,** solange ihr Fenster offen ist (Deckkraft 0). Ihr Platz schließt sich über einen federnden negativen `margin-bottom`, so rückt auch der Rest der Seite nach. Beim Schließen öffnet er sich wieder, bis das Fenster ankommt.
5. **Durchsichtige Zeilen** geben der Form die Farbe der Fläche darunter (`surfaceOf`), ohne Rand. Sonst scheint die Zeile vor der Übergabe durch, und die Beschriftung steht doppelt.
6. **Lage:** Das Fenster steht mittig über dem Inhalt, nicht über dem ganzen Bildschirm (neben einer Seitenleiste rückte es sonst zu ihr hin). Am Handy steht es mittig statt unten an der Tab-Leiste, damit man die Liste nachrücken sieht.

| Was | Wert |
|---|---|
| Federn Öffnen (`SOFT`, Ober- / Unterkante) | `spring(0.38, 0)` / `spring(0.42, 0)` |
| Federn Schließen | `spring(0.36, 0)` / `spring(0.4, 0)`, beide `trimmed` |
| `GLASS` | top 1.15, drop 1.05, squeeze 1, over 0.12 |
| Inhalt mitdehnen (`STRETCH`) | 0.6 |
| Trägheit (`INERTIA_STILL`) | gain 0.06 je px/ms, max 0.15, Feder 0.21 s, Dämpfung 1 |
| Platz schließen / öffnen | `spring(0.56, 0.1)` ab halber Lösezeit / `spring(0.4, 0)` bis zur Landung |
| Inhalt beim Schließen | Deckkraft `1 − ramp(whole, 0.55, 0.85)` (mit der ganzen Form, sonst bleibt eine leere Fläche) |

Verworfen: die Zeile gedämpft stehen lassen (der alte Knopf blieb sichtbar), ein leerer Platz ohne Nachrücken, Nachrücken mit kräftigem Nachschwingen oder als Welle („too much“). Bewegungsunschärfe wurde gar nicht erst gebaut, weil 32 Bänder mit je einem Weichzeichner am iPad ruckeln würden.

## Variante Einzelknopf (großes Fenster aus einem Knopf ohne Reihe)

Abgestimmt am 19.12.2026 in fünf Entwürfen am Fenster „Alle Rollen“, das aus dem Titel der Schriftrolle kommt. Wabbeln wie Gelee wurde verworfen: Mehrere Bewegungen überschnitten sich, es wirkte weniger flüssig. Gewünscht war genau die Qualität der Kopfzeilen-Knöpfe.

1. **Flasche ohne Reihe (`data-flask`):** dieselbe Form `FLASK` und dieselben Federn wie die Kopfzeile, aber ohne Feder-Kette der Nachbarn. Der Knopf wird nur unsichtbar (Deckkraft 0), sein Platz bleibt, sonst verrutscht, was neben ihm steht.
2. **Kein Vorauseilen des Inhalts:** Nur in der Reihe eilt der Inhalt beim Schließen voraus. Bei einem großen Fenster bliebe sonst eine große leere Fläche stehen, die hell aufblitzt. Er vergeht mit der ganzen Form (`1 − ramp(whole, 0.55, 0.85)`).
3. **Rand und Schatten kommen allmählich** (`strokeOpacity 1 − smooth(ramp(whole, 0.1, 0.65))`): Eine helle Randlinie hob sich sonst sofort hart von einer getönten Kopfzeile ab.
4. **Federn nach Größe (`springsFor`):** Große Fenster dehnen die Dauer ihrer Federn um `k = √(Diagonale / 640)`, höchstens 1,4, auf 0,05 gerundet. Bei gleicher Dauer legte das große Fenster je Bild drei- bis viermal so viel Weg zurück wie ein kleines und wirkte, als hätte es weniger Bilder. Die Kopfzeilen-Reihe bleibt unverändert.

Filme (60 fps, Bild für Bild): `filme/einzelknopf-ipad.mp4`, `filme/einzelknopf-handy.mp4`.

## Abgestimmte Werte

| Was | Wert |
|---|---|
| Federn Öffnen (Oberkante / Unterkante) | `spring(0.34, 0)` / `spring(0.38, 0)`, ohne Überschwingen, 95 % nach gut 0,25 s |
| Federn Schließen (Ober- / Unterkante) | `spring(0.3, 0)` / `spring(0.34, 0)`, jeweils bei 99,5 % abgeschnitten und neu skaliert (`trimmed`), damit die Landung nicht hart stoppt |
| Flasche (`FLASK`) | top 1.7, drop 1.3, squeeze 0.6, over 0.3 |
| Inhalt beim Öffnen | sichtbar ohne Verzögerung, Deckkraft `1 − ramp(c, 0.82, 0.97)` |
| Inhalt beim Schließen | Deckkraft `1 − ramp(c, 0.4, 0.72)`, kleiner Nachlauf, der zur Landung hin verschwindet |
| Bänder | 32, Schritte alle 4 ms |
| Gedämpfter Knopf bei einfachen Fenstern | Deckkraft 0,6 (`BUTTON_DIM`) |

## Verworfen (und warum)

- **Kippen (rotateX):** wirkte wie ein „billiger Taschenspielertrick“.
- **Einsaugen wie ein Staubsauger:** negative Bildsprache.
- **Überblenden zwischen Ebene und echtem Fenster:** sieht man als Flackern. Stattdessen gibt es eine harte Übergabe an einer Stelle, an der beide gleich aussehen.
- **Überschwingen beim Öffnen** (`spring(0.45, 0.25)`, Listenzeilen `0.18`, Tropfen mit Zurückfedern): wirkte „billig“. Im Vergleich mit stärkerer Federung (0.4) und ohne fiel die Wahl klar auf „ohne“, für alle Fenster (20.12.2026).
- **Nachjustieren nach der Ankunft:** Der Inhalt darf nach dem Landen nicht noch einmal wackeln. Darum landet die Form genau als fertiger Knopf.
- **Inhalt außerhalb der Form:** Er muss immer innerhalb des verformten Fensters bleiben, auch einzelne Kästen.
- **Fertige Kästen, die spät hereinzoomen:** Der Inhalt verformt sich von Anfang an mit, statt am Ende einzublenden.
- **Sichtbare Stufen in der Form:** Die Form ist ein glatter SVG-Pfad, nur der Inhalt läuft in Bändern.

## Stolperfallen

- **rAF und Web Animations driften auseinander.** Läuft die Form per rAF und der Inhalt per WAAPI auf dem Compositor, ragt der Inhalt über die Form, sobald der Hauptthread ein Bild verliert. Alles, was zusammenpassen muss, im selben rAF-Schritt setzen. Angehaltene Standbilder (`currentTime`) zeigen das nicht, nur echte Filmbilder.
- **Leeres Bild bei der Übergabe am Handy:** Ein Element, das im Moment der Übergabe sichtbar wird, ist im ersten Bild oft noch nicht gezeichnet. Darum 100 ms früher darunter legen.
- **Timer und Animationsuhr:** Für die Übergabe dieselbe Uhr nehmen wie für die Animation, kein `setTimeout`.
- **`animation-direction: reverse` mit Federkurve** spielt auch die Feder rückwärts. Darum gibt es eigene Keyframes für die Gegenrichtung.
- **Fenster mit `transition: transform`:** Eine Klasse, die `transform` ändert, muss vor dem Messen ohne Übergang gesetzt werden, sonst misst der Morph die alte Lage.
- **Schatten nicht als Filter an einer Form, die sich jedes Bild ändert.** `filter: drop-shadow` am SVG-Pfad wurde in jedem Bild in voller Größe neu weichgezeichnet. Das waren gut 85 % der Rasterarbeit, und große Fenster ruckelten. Besser ist eine halb so große Leinwand: Dort wird die Form weit links außerhalb gefüllt, und nur ihr Schatten (`shadowBlur`, `shadowOffsetX + FAR`) fällt auf die Fläche.
- **Bänder als Streifen in eigener Größe:** Jedes Band ist ein `overflow: hidden`-Streifen mit Drehpunkt an der Fensterecke (`transform-origin: 0 -y0`), keine ganze Kopie mit `clip-path`. Sonst rastert jedes Band das ganze Fenster.
- **Filme mit echter Bildrate:** Eine Echtzeit-Aufnahme mit Playwright hat nur 25 fps und lässt Bilder aus. Zum Abstimmen besser jede neue Animation anhalten (`Element.prototype.animate` umhüllen, dazu `document.getAnimations()`), die virtuelle Zeit in 1/60-s-Schritten vorstellen und nach zwei rAF ein Bild aufnehmen.
- **Kein Nachrücken bei der Übergabe.** Die Ebene muss im letzten Bild genau so aussehen wie das echte Fenster, sonst springt es um einen Pixel, nachdem schon alles stillstand. Was dafür nötig war (gemessen Bild für Bild in voller Handy-Auflösung, `page.screenshot({ scale: 'device' })`; `Page.captureScreenshot` mit `clip` liefert unter der Emulation alte Bilder, ohne `clip` nur 1×):
  - Federn nicht bei `settle` abschneiden: Der Rest (0,6 %) sprang im letzten Bild. `spring()` lässt die Abweichung im letzten Teil weich auf null schwinden.
  - Die Kopie behält ihren Rand (`border-color: transparent`, nicht `border: none`): Bei `box-sizing: border-box` lag ihr Inhalt sonst 1 px versetzt und war 2 px breiter.
  - Die Bänder liegen wie das echte Fenster: dieselbe Lage ohne `transform`, dann dieselbe Verschiebung (`translate(-50%, -50%)` mit Bruchteilen), Schnitte auf ganzen Pixeln. Sonst rundet der Browser einzelne Zeilen anders.
  - Steht der Inhalt unverformt, ist er keine eigene Ebene mehr (`will-change: auto`) und liegt auf deckendem Grund. Als Ebene oder auf durchsichtigem Grund zeichnet der Browser Schrift anders.
  - Übergabe erst, wenn die Form auf einen Viertelpixel stimmt (`restIndex`, `fitIndex`, `HANDOFF_PX`). Der SVG-Strich liegt halb außen, der CSS-Rand innen: Umriss um den halben Rand nach innen rücken (`insetShape`).
- **„Bewegung reduzieren“:** `still()` schaltet alles auf einfaches Ein- und Ausblenden.

## Übertragen auf ein anderes Projekt

- `motion.ts`, `morph.ts` und `sheet-swipe.ts` einfach übernehmen. Aus `motion.ts` braucht man nur `spring` und `still`.
- `funnel()` ist normales DOM-JavaScript. In React oder Vue ruft man es beim Öffnen und Schließen auf und hält das Fenster beim Schließen so lange im DOM, bis die zurückgegebene Dauer abgelaufen ist (in Svelte erledigt das `out:go`).
- Den Knopf blendet man aus (`display: none`), solange sein Fenster offen ist.
- In nativen Apps (SwiftUI, Compose) übernimmt man die Ideen und Werte, nicht den Code: Federn mit denselben Werten, Form als Pfad, Inhalt als Maske in Streifen.
