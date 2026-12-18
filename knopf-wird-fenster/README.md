# Knopf wird Fenster

Ein Knopf in einer Reihe (in Momozì 2 die Kopfzeile mit HSK, Serie und XP) verwandelt sich beim Tippen flüssig in sein Fenster und beim Schließen wieder zurück. Die Nachbarn in der Reihe reagieren darauf wie eine weiche Kette. Vorbild waren die Musik-App und Liquid Glass von Apple, allerdings ohne die Glas-Optik.

Der Code stammt aus Momozì 2 (Svelte 5, Stand 18.12.2026) und wurde dort Bild für Bild abgestimmt. Die Datei hier ist eine Vorlage zum Übertragen, kein fertiges Paket: `Popup.svelte` importiert noch Bausteine aus Momozì 2 (Icon, stylus), die man im neuen Projekt ersetzt oder weglässt.

Filme: [filme/handy.mp4](filme/handy.mp4) und [filme/ipad.mp4](filme/ipad.mp4). Nacheinander öffnen und schließen die Flamme (Mitte), HSK (Rand) und XP. Die Filme laufen mit 25 Bildern pro Sekunde, am Gerät läuft es flüssiger.

## Dateien

| Datei | Inhalt | Abhängig von |
|---|---|---|
| `src/lib/motion.ts` | Federn: `spring(response, bounce)` liefert Dauer und Kurve, dazu `cssEase` und die Standardfedern | nur Typen von Svelte |
| `src/lib/morph.ts` | Rechnung des Morphs ohne DOM: Trichterform (`funnelShape`, `FLASK`), Umriss als SVG-Pfad, Übergabestellen (`fitIndex`, `shapeClosed`), Nachlauf (`follow`) | nichts |
| `src/lib/jelly.ts` | Reihe als Feder-Kette (`simulate`, `WAVE`), Züge von außen (`pulls`, `pullAt`), Höhe zur Breite | nichts |
| `src/lib/sheet-swipe.ts` | Fenster mit dem Finger wegziehen: wann ein Zug schließt, Endgeschwindigkeit | nichts |
| `src/components/Popup.svelte` | Zusammenspiel im DOM: `funnel()` (Fenster-Morph), `slideRow()` (Kette), `skin()`/`play()` (verformbare Haut der Knöpfe), `come`/`go` (Svelte-Übergänge) | alles oben |
| `src/lib/*.test.ts` | Tests der reinen Rechnung (`npm install && npm test`) | vitest |

Die drei Rechen-Dateien laufen in jedem Framework unverändert. Übertragen muss man nur `Popup.svelte`.

## So funktioniert es

### Fenster aus dem Knopf (`funnel`)

1. Beim Öffnen und Schließen liegt über allem eine Ebene `div.genie` (fest positioniert, `inert`, gleicher z-index wie das Fenster). Darin liegen ein SVG mit der Form, ein zweiter Pfad für den Schatten, eine Kopie des Fensterinhalts und eine Kopie der Knopfbeschriftung. Das echte Fenster ist so lange unsichtbar.
2. Die Form ist ein Trichter bzw. eine Flasche (`funnelShape`): Oben ist sie so breit wie der Knopf, nach unten öffnet sie sich zum Fenster. Der Wert `closed` läuft von 1 (Knopf) bis 0 (Fenster). Beim Öffnen schwingt er leicht unter 0 (Überschwingen): Die Form wird dann etwas breiter und länger, die Oberkante bleibt.
3. Der Inhalt wird in 32 waagerechte Bänder geschnitten (`clip-path: inset` je Band). Jedes Band wird so gestaucht und verschoben, dass es nie über die Form hinausragt. Die Breite je Band ist das Minimum aus sichtbarem Umriss und eigenem Umriss, abzüglich des Rands, der zum Ende hin auf 0 ausläuft.
4. **Alles wird im selben `requestAnimationFrame`-Schritt gezeichnet**: Form, Schatten, Bänder und Beschriftung. Die Werte sind vorher in 4-ms-Schritten berechnet. Die Uhr ist `currentTime` einer leeren Web Animation auf der Ebene, nicht `performance.now()`.
5. Übergabe ohne Überblenden: Beim Schließen endet die Ebene genau dann, wenn die Form dem Knopf auf 1 px gleicht (`fitIndex`), beim Öffnen, wenn die Form zur Ruhe gekommen ist (|Wert| ≤ 0,007). Das echte Fenster bzw. der Knopf wird schon 100 ms vorher unter der Ebene sichtbar (`early`), sonst fehlt am Handy ein Bild lang alles. Die Ebene verschwindet mit `display: none` und wird erst 300 ms später entfernt.
6. Die Beschriftung des Knopfs entsteht in der Form: Deckkraft über `ramp(whole, 0.8, 0.98)`, Größe 0,6 → 1. `whole` ist die geometrische Geschlossenheit (`shapeClosed`), nicht die Zeit. Die Farbe der Fläche mischt sich ab `whole` 0,5 vom Fenster zum Knopf.

### Reihe als Feder-Kette (`slideRow`, `jelly.ts`)

- Jeder Knopf hat eine linke und eine rechte Kante. Dazwischen sitzt eine Feder (der Knopf ist etwas nachgiebig), zwischen den Knöpfen eine Abstandsfeder, und jede Kante wird zu ihrem Platz zurückgezogen. Hängt die Reihe an einer Wand (rechtsbündig), hält eine Wandfeder das Ende.
- Die Rechnung läuft vorab mit 8 Unterschritten je Bild. Die Bilder werden als Web Animation abgespielt: Der Knopf bekommt eine eigene Haut (`.fold-skin`), die sich voll verformt, und die Schrift macht nur 30 % mit (`TEXT_GIVE`).
- **Öffnen in der Mitte:** Die Lücke bleibt offen, bis das Fenster sich gelöst hat (25 % seines Wegs, `LIFT`). Dann rutschen die Nachbarn hinein, der nächste zuerst.
- **Schließen in der Mitte:** Die Nachbarn weichen aus, bis die Lücke so breit ist wie der Knopf. Genau dann landet das Fenster als fertiger Knopf. Er steht fest (`pinned`), und nur sein Aufprall läuft als Welle hinaus (Stoß 80 bis 160 px/s).
- **Knopf am Rand ohne Lücke:** Das Fenster zieht den Nachbarn mit. Beim Öffnen ist das ein kurzer weicher Zug (sin², 24000 px/s², 100 ms), beim Schließen folgt der Zug dem Tempo des zurückfließenden Fensters (`drawAlong`, gleicher Gesamtschwung von 2000 px/s). Die Kette ist dafür etwas weniger gedämpft (`EDGE_WAVE`), damit die Welle nachschwingt und nach außen abklingt.

## Abgestimmte Werte

| Was | Wert |
|---|---|
| Federn Öffnen (Oberkante / Unterkante) | `spring(0.45, 0.25)` / `spring(0.52, 0.32)` |
| Federn Schließen (Ober- / Unterkante) | `spring(0.3, 0)` / `spring(0.34, 0)`, jeweils bei 99,5 % abgeschnitten und neu skaliert (`trimmed`), damit die Landung nicht hart stoppt |
| Flasche (`FLASK`) | top 1.7, drop 1.3, squeeze 0.6, over 0.3 |
| Inhalt beim Öffnen | sichtbar ohne Verzögerung, Deckkraft `1 − ramp(c, 0.82, 0.97)` |
| Inhalt beim Schließen | Deckkraft `1 − ramp(c, 0.4, 0.72)`, kleiner Nachlauf, der zur Landung hin verschwindet |
| Bänder | 32, Schritte alle 4 ms |
| Kette (`WAVE`) | body 550, gap 900, home 200, wall 400, Dämpfung 9 / 12 / 16, Dehnung 0,0003 je px/s bis 10 % |
| Rand-Welle (`EDGE_WAVE`) | wie `WAVE`, Dämpfung body 7, gap 10, home 12 |
| Gedämpfter Knopf bei normalen Fenstern | Deckkraft 0,6 (`BUTTON_DIM`) |

## Verworfen (und warum)

- **Kippen (rotateX):** wirkte wie ein „billiger Taschenspielertrick“.
- **Einsaugen wie ein Staubsauger:** negative Bildsprache.
- **Überblenden zwischen Ebene und echtem Fenster:** sieht man als Flackern. Stattdessen gibt es eine harte Übergabe an einer Stelle, an der beide gleich aussehen.
- **Nachjustieren nach der Ankunft:** Der Inhalt darf nach dem Landen nicht noch einmal wackeln. Darum landet die Form genau als fertiger Knopf, und der Knopf steht danach fest.
- **Inhalt außerhalb der Form:** Er muss immer innerhalb des verformten Fensters bleiben, auch einzelne Kästen.
- **Fertige Kästen, die spät hereinzoomen:** Der Inhalt verformt sich von Anfang an mit, statt am Ende einzublenden.
- **Streifen sichtbar als Stufen:** Die Form ist ein glatter SVG-Pfad, nur der Inhalt läuft in Bändern.
- **Rand-Welle als kopierter kurzer Stoß beim Landen:** wirkte unsauber und verzögert. Der Zug muss an der Bewegung des Fensters hängen.

## Stolperfallen

- **rAF und Web Animations driften auseinander.** Läuft die Form per rAF und der Inhalt per WAAPI auf dem Compositor, ragt der Inhalt über die Form, sobald der Hauptthread ein Bild verliert. Alles, was zusammenpassen muss, im selben rAF-Schritt setzen. Angehaltene Standbilder (`currentTime`) zeigen das nicht, nur echte Filmbilder.
- **Leeres Bild bei der Übergabe am Handy:** Ein Element, das im Moment der Übergabe sichtbar wird, ist im ersten Bild oft noch nicht gezeichnet. Darum 100 ms früher darunter legen.
- **Farbübergänge an Knöpfen:** Hat der Knopf eine CSS-`transition` auf Farbe, sind Haut und Knopf beim Wechsel kurz doppelt oder halb da. Darum setzen `skin`/`unskin` `transition: none`.
- **Timer und Animationsuhr:** Für die Übergabe dieselbe Uhr nehmen wie für die Animation, kein `setTimeout`.
- **`animation-direction: reverse` mit Federkurve** spielt auch die Feder rückwärts. Darum gibt es eigene Keyframes für die Gegenrichtung.
- **Fenster mit `transition: transform`:** Eine Klasse, die `transform` ändert, muss vor dem Messen ohne Übergang gesetzt werden, sonst misst der Morph die alte Lage.
- **„Bewegung reduzieren“:** `still()` aus `motion.ts` schaltet alles auf einfaches Ein- und Ausblenden.

## Übertragen auf ein anderes Projekt

- `motion.ts`, `morph.ts`, `jelly.ts` und `sheet-swipe.ts` einfach übernehmen. Aus `motion.ts` braucht man nur `spring` und `still`; die Svelte-Übergänge darin kann man weglassen.
- `funnel()` und `slideRow()` aus `Popup.svelte` sind normales DOM-JavaScript. In React oder Vue ruft man sie beim Öffnen und Schließen auf. Statt des Svelte-Übergangs (`in:come`, `out:go`) hält man das Fenster so lange im DOM, bis die zurückgegebene Dauer abgelaufen ist.
- Die Knöpfe der Reihe brauchen einen gemeinsamen Elternteil mit `data-fold`. Für den Knopf, der gerade zum Fenster wird, gilt `display: none`, solange das Fenster offen ist.
- In nativen Apps (SwiftUI, Compose) übernimmt man die Ideen und Werte, nicht den Code: Federn mit denselben Werten, Form als Pfad, Inhalt als Maske, die Kette als eigene kleine Federrechnung.
