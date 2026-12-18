# Wackelleiste

Eine Reihe von Knöpfen verhält sich wie eine weiche Kette, ähnlich wie Wackelpudding. Verschwindet ein Knopf (etwa weil er zu seinem Fenster wird), rutschen die Nachbarn in die Lücke, dehnen sich dabei in Fahrtrichtung und schwingen nach, der nächste stärker als der übernächste. Kommt er zurück, weichen sie aus, und sein Aufprall läuft als Welle hinaus. In Momozì 2 ist das die Kopfzeile mit HSK, Serie und XP.

Gedacht ist sie zusammen mit dem [fließenden Fenster](../fliessendes-fenster/), sie funktioniert aber mit jedem Ein- und Ausblenden eines Knopfs.

Der Code stammt aus Momozì 2 (Svelte 5, Stand 18.12.2026). Die Rechnung (`jelly.ts`) läuft überall unverändert. Der DOM-Teil steht in `Popup.svelte` als Vorlage: `slideRow`, `skin`, `unskin`, `play`, `EDGE_PULL`, `EDGE_WAVE`, `drawAlong`, `liftMs`. Der Rest der Datei gehört zum Fenster.

Filme: [filme/handy.mp4](filme/handy.mp4) und [filme/ipad.mp4](filme/ipad.mp4). Nacheinander öffnen und schließen die Flamme (Mitte), HSK (Rand) und XP. Sie laufen mit 25 Bildern pro Sekunde, am Gerät läuft es flüssiger.

## Dateien

| Datei | Inhalt |
|---|---|
| `src/lib/jelly.ts` | Feder-Kette ohne DOM: `simulate`, `WAVE`, Züge von außen (`pulls`, `pullAt`), `settle`, `heightFor` (Höhe zur Breite) |
| `src/lib/motion.ts` | Federn (`spring`), für die Zeitpunkte des Fensters |
| `src/components/Popup.svelte` | Vorlage für den DOM-Teil (Funktionen siehe oben) |
| `src/lib/jelly.test.ts` | Tests der Rechnung (`npm install && npm test`) |

## So funktioniert es

- Jeder Knopf hat eine linke und eine rechte Kante. Dazwischen sitzt eine Feder (der Knopf ist etwas nachgiebig), zwischen den Knöpfen eine Abstandsfeder, und jede Kante wird zu ihrem Platz zurückgezogen. Hängt die Reihe an einer Wand (rechtsbündig), hält eine Wandfeder das Ende.
- Wer schnell rutscht, zieht sich in Fahrtrichtung in die Länge (wie ein Tropfen). Wird ein Knopf schmaler, wird er etwas höher, als behielte er sein Volumen.
- Die Rechnung läuft vorab mit 8 Unterschritten je Bild und ergibt je Bild Verschiebung und Breite jedes Knopfs. Die Bilder werden als Web Animation abgespielt: Der Knopf bekommt eine eigene Haut (`.fold-skin`, Hintergrund, Rand, Ecken), die sich voll verformt, und die Schrift macht nur 30 % mit.
- **Knopf in der Mitte verschwindet:** Die Lücke bleibt offen, bis das Fenster sich gelöst hat (25 % seines Wegs). Dann rutschen die Nachbarn hinein, der nächste zuerst.
- **Knopf in der Mitte kommt zurück:** Die Nachbarn weichen aus, bis die Lücke so breit ist wie der Knopf. Genau dann landet er. Er steht danach fest (`pinned`), und nur sein Aufprall läuft als Welle hinaus (Stoß 80 bis 160 px/s).
- **Knopf am Rand ohne Lücke** (er sitzt an der Seite, an der die Reihe hängt, also verschiebt sich nichts): Das Fenster zieht den Nachbarn mit. Beim Öffnen ist das ein kurzer weicher Zug (sin²), beim Schließen folgt der Zug dem Tempo des zurückfließenden Fensters (`drawAlong`): kräftig am Anfang, ausklingend bis zur Landung, mit gleich viel Schwung insgesamt. Die Kette ist dafür etwas weniger gedämpft, damit die Welle nachschwingt und nach außen abklingt.

## Abgestimmte Werte

| Was | Wert |
|---|---|
| Kette (`WAVE`) | body 550, gap 900, home 200, wall 400, Dämpfung body 9, gap 12, home 16 |
| Dehnung beim Rutschen | 0,0003 je px/s, höchstens 10 % |
| Schrift gibt nach | 30 % der Verformung (`TEXT_GIVE`) |
| Stoß bei der Landung (Mitte) | 80 bis 160 px/s, je nach Tempo des Fensters |
| Rand: Zug beim Öffnen (`EDGE_PULL`) | 24000 px/s², 100 ms, sin², ab Start des Fensters |
| Rand: Zug beim Schließen (`drawAlong`) | Verlauf wie das Tempo der Fensterfeder, Gesamtschwung 2000 px/s |
| Rand: Kette (`EDGE_WAVE`) | wie `WAVE`, Dämpfung body 7, gap 10, home 12 |
| Ergebnis am Rand | nächster Knopf rund 20 px, übernächster rund 8 px, ein bis zwei Nachschwinger |

## Verworfen (und warum)

- **Rand-Knopf ohne Bewegung der Reihe:** zu wenig lebendig, wenn sich beim Öffnen und Schließen von HSK nichts rührt.
- **Rand: ein einzelner Stoß:** zu schwach und „wellt nur einmal auf“. Gewünscht ist eine abklingende Welle, vorne stärker als hinten.
- **Rand: Zug erst nach dem Ablösen:** wirkt verzögert. Ohne Lücke muss der Zug sofort mit dem Fenster beginnen.
- **Rand: eigener Schub bei der Landung, kopiert vom Öffnen:** wirkte unsauber und passte nicht zur Bewegung des Fensters. Der Zug muss an der Fensterbewegung hängen.

## Stolperfallen

- **Farbübergänge an Knöpfen:** Hat der Knopf eine CSS-`transition` auf Farbe, sind Haut und Knopf beim Wechsel kurz doppelt oder halb da (blasse Nachbarn). Darum setzen `skin`/`unskin` `transition: none`.
- **Die Rechnung hört knapp vor der Ruhelage auf.** `settle` legt das letzte Bild genau auf die Ruhelage, sonst springt der Knopf am Ende um Bruchteile eines Pixels.
- **Laufende Wellen abbrechen:** Vor jeder neuen Welle die alten Animationen der Reihe abbrechen (markiert mit `fold`), sonst überlagern sie sich.

## Übertragen auf ein anderes Projekt

- `jelly.ts` übernehmen. `simulate(rest, layout, state, optionen)` bekommt die Ruhelage, die Lage im Layout und den Startzustand (Kanten und Tempo) und liefert Bilder.
- Ablauf im DOM: Lage aller Knöpfe messen, Knopf aus- oder einblenden, neue Lage messen, von der alten zur neuen Lage rechnen, die Bilder als Web Animation (`translate` und `scale`) abspielen.
- In nativen Apps übernimmt man die Federkette als kleine eigene Rechnung und spielt die Bilder über die Layer-Transformation ab.
