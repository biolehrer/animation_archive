# Weiches Aufklappen

Ein aufklappbarer Abschnitt erscheint nicht auf einen Schlag. Die Fläche dehnt sich ohne Überschwingen nach unten, alles darunter rückt mit, und der Inhalt kommt in Lesereihenfolge: Zeile für Zeile blendet als Ganzes weich ein, die nächste kurz nach der vorigen, und dabei sinkt der Inhalt ein paar Pixel an seinen Platz. Vorbild war das Store-Menü auf apple.com. Beim Zuklappen blendet der Inhalt zügig aus, dann schließt sich die Höhe.

Herkunft: Momozì 2 (Dezember 2026), Stand momozi-v2 PR #510. Eingesetzt im Lehrplan (Einheiten, Lektionen), in der Grammatik, unter Kultur, im Abschlusstest, in den Optionen sowie bei „Weitere Bedeutungen“, „Mehr dazu“ und der Übersetzung in Texten. Frühere Fassung (nur Höhe mit Feder): PR #444.

## Wie es funktioniert

- `src/disclose.ts`
  - `disclose(details)` für `<details>`, in Svelte als `{@attach disclose}`. In anderen Frameworks ruft man die Funktion mit dem Element auf und ruft beim Abbauen die Rückgabe auf.
    - Der Klick auf `<summary>` wird abgefangen. Ein Fortschritt t (0 zu, 1 offen) trägt die Höhe als Web Animation. Die Kurve wird als Stützpunkte in Keyframes gelegt, damit eine Umkehr mittendrin von der aktuellen Stelle aus weiterläuft.
    - `open` wird beim Aufklappen sofort gesetzt und beim Zuklappen erst am Ende abgeschaltet.
    - `data-closing` steht am Element, solange es zuklappt. Damit dreht ein Pfeil schon beim Tippen zurück.
  - `unfold`: dasselbe als Svelte-Übergang für `{#if}`. Höhe, Innen- und Außenabstand wachsen mit, und der `gap` zum Nachbarn in Flex/Grid wird über den Außenabstand ausgeglichen (sonst springt alles darunter um den Abstand). Gemessen wird einmal je Element, sonst misst eine Umkehr mittendrin die Zwischenhöhe.
- `src/reveal.ts`: zeigt den Inhalt zeilenweise. Eine CSS-Maske liegt über dem Inhalt.
  - Gesucht werden Textzeilen über `Range.getClientRects`, Flächen mit eigener Farbe (Kreise, Symbole), Bilder und Ränder.
  - Diese Stücke werden zu Zeilen nach Höhe gruppiert. Flächen gehören zur Zeile, in der ihr oberer Rand liegt.
  - Je Bild bekommt die Maske wenige Ebenen: Fertige Zeilen oben bilden eine Ebene über die volle Breite, jede laufende Zeile eine für ihren Text und je eine für ihre Flächen.
  - Dazu läuft `translate` von −4 px auf 0. Am Ende fällt die Maske ganz weg.
- `src/paint-visible.ts`: für lange Listen (Lehrplan mit über 70 Einheiten). Es setzt `content-visibility: auto` an die Einträge, und als Platzhalter `contain-intrinsic-height: auto <gemessene Inhaltshöhe>`. Sonst zeichnet der Browser beim Aufklappen in jedem Bild alles darunter neu.
- Bei „Bewegung reduzieren“ wird nur kurz übergeblendet.

## Werte

| | Wert |
|---|---|
| Höhe | `cubic-bezier(0.4, 0, 0.2, 1)` in beide Richtungen, Dauer `min(560, 300 + 9·√Höhe)` ms, zu 80 % davon |
| Zeile | 260 ms, `cubic-bezier(0.4, 0, 0.6, 1)`, nächste Zeile 28 ms später, die letzte sichtbare beginnt spätestens nach 360 ms, Beginn 40 ms nach dem Tipp |
| Sinken | 4 px, `cubic-bezier(0.2, 0, 0.2, 1)`, so lange wie die Zeilen kommen |
| Zuklappen | Inhalt blendet aus und ist bei 55 % der Höhe fort (smoothstep), danach schließt sich nur noch die Fläche |

Aus dem Apple-Video (60 fps) abgelesen: Die Fläche dehnt sich in etwa 0,2 s. Jede Zeile blendet als Ganzes ein (kein Wischen von links), etwa 2 Bilder nach der vorigen, Spalte für Spalte. Dabei sinkt sie 1–3 px. Beim Zuklappen ist alles in etwa 0,1 s fort.

## Verworfen

- Nur die Höhe mit Feder und dazu einfaches Einblenden war dem Nutzer zu wenig („zeilenweise in Lesereihenfolge“).
- Zeilen, die von links aufgezogen werden, also ein Wischen je Zeile, wichen vom Vorbild ab. Bei Apple blendet jede Zeile als Ganzes ein.
- Überschwingen beim Aufklappen: Federnde Fenster mag der Nutzer nicht.

## Stolperfallen

- Inhalt zugeklappter `<details>` liefert über `Range.getClientRects` trotzdem Rechtecke. Er muss übersprungen werden (nur die `<summary>` zählt), sonst wird die Maske riesig und alles erscheint gleichmäßig.
- Eine Fläche in der Farbe des Untergrunds darf nicht als Fläche zählen, sonst erscheint alles darauf auf einmal.
- Zeilen unterhalb des Bildschirms dürfen nicht ins Tempo zählen. Sie kommen mit der letzten sichtbaren, sonst wirkt das Einblenden gleichförmig langsam.
- Svelte 5: Gibt ein Übergang eine Funktion `({direction}) => config` zurück, erfährt er die Richtung auch bei `transition:`.
- Bildrate, gemessen mit Playwright, `Emulation.setCPUThrottlingRate` und den Abständen der rAF-Aufrufe:
  - Ohne Drossel laufen alle Fälle mit 60 Hz.
  - Bei 4-facher Drossel verlor die Einheit im Lehrplan anfangs 12–17 Bilder. Fast alles davon war das Neuzeichnen der Seite darunter, die beim Aufziehen mitrückt. Ein Teil kam von einer Maske mit einer Ebene je Textstück.
  - Mit wenigen Masken-Ebenen und `paint-visible` bleibt nur das erste Bild nach dem Tipp (der Aufbau des neuen Inhalts).
  - `contain: paint` an den Karten half nicht.
- `content-visibility` mit geschätzter Höhe ist wertlos für Safari: Safari hat keine Scroll-Verankerung, und die Seite springt beim Hochscrollen, sobald ein Eintrag erstmals gezeichnet wird.
  - Deshalb nimmt `paint-visible` die gemessene Höhe. Sie ist die Inhaltshöhe ohne Rand und Innenabstand, denn `contain-intrinsic-height` gilt für den Inhalt. Mit `offsetHeight` wurde das Dokument je Eintrag 2 px zu lang.
  - Gemessen wird die berechnete `height`, nicht das Rechteck, damit eine laufende Verkleinerung (Seitenwechsel) nicht mitzählt. Bei neuer Breite wird neu gemessen.
  - Geprüft mit `overflow-anchor: none`: Sprünge 0 px, Dokumenthöhe wie ohne.
- Messen und Filmen: Filme mit falscher Uhr (rAF, Zeitgeber und Web Animations Bild für Bild) zeigen keine Hänger. Die Bildrate misst man in Echtzeit.

## Übertragen

Reines DOM bis auf `unfold`, das Svelte-Übergänge nutzt. `motion.ts` liefert `bezier`, `FADE_MS` und `still()`. In einem anderen Projekt genügen eine Bezier-Funktion und die Abfrage `prefers-reduced-motion`. `npm install && npm test` läuft die Tests (Zeilen gruppieren, Maske, Kurve, Dauer).

## Filme

- `filme/handy-zeilenweise-wie-apple.mp4`: die abgenommene Fassung (zeilenweise wie bei Apple).
- `filme/handy-lehrplan.mp4`: frühere Fassung (nur Höhe mit Feder), Einheit und Lektion.
- `filme/handy-weitere-stufen-und-nachfragen.mp4`: frühere Fassung, „Weitere Stufen“ auf der Speicher-Seite, danach Nachfragen als Fenster aus dem Knopf (Variante Glasstück aus `fliessendes-fenster/`).
