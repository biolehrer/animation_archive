# Weiches Aufklappen

Ein `<details>` klappt nicht auf einen Schlag auf, sondern sein Inhalt wächst mit einer ruhigen Feder auf, und alles darunter rückt mit. Beim Zuklappen schrumpft er zügig wieder. Ein Pfeil in der Zusammenfassung dreht schon beim Tippen zurück, nicht erst am Ende.

Herkunft: Momozì 2 (Dezember 2026): „Mehr“ in den Optionen, Einheiten und Lektionen im Lehrplan, „Weitere Stufen“ auf der Speicher-Seite, Code zum Abtippen im QR-Fenster von Backup & Sync. Stand momozi-v2 PR #444.

## Wie es funktioniert

`src/disclose.ts`, in Svelte als `{@attach disclose}` am `<details>` (in anderen Frameworks: Funktion mit dem Element aufrufen, Rückgabe beim Abbauen aufrufen).

- Der Klick auf `<summary>` wird abgefangen. Beim Öffnen wird `open` sofort gesetzt, dann läuft die Höhe von der alten (`offsetHeight`) zur neuen (`scrollHeight`) als Web Animation; `overflow: hidden` schneidet den Inhalt so lange ab.
- Beim Zuklappen läuft die Höhe zurück auf die Höhe der Zusammenfassung; `open` wird erst am Ende abgeschaltet, sonst wäre der Inhalt sofort fort.
- Web Animations kennen keine Feder als Kurve: Die Feder wird in 20 Stützpunkte zerlegt (`offset` je Keyframe).
- Ziel aus dem echten Zustand: geöffnet wird, wenn `open` aus ist oder gerade zugeklappt wird. So klappt der nächste Tipp auch dann zu, wenn das `<details>` von außen geöffnet wurde (etwa „Alles aufklappen“).
- `data-closing` steht am `<details>`, solange es zuklappt. CSS für den Pfeil: `details[open]:not([data-closing]) > summary > .chev { transform: rotate(90deg) }`.
- Bei „Bewegung reduzieren“ oder ohne Web Animations: normales Auf- und Zuklappen.

## Werte

| | Feder | Dauer |
|---|---|---|
| Aufklappen | `CALM` = spring(0.4, 0), ohne Überschwingen | ~0,4 s bis zur Ruhe |
| Zuklappen | `exitEase` (0.4 p + 0.6 p²), zügig | `EXIT_MS` 180 ms |
| Pfeil | CSS `var(--spring-snappy)` (spring(0.3, 0.25) als `linear()`), `--dur-snappy` 0,34 s | |

## Stolperfallen

- Die Höhe ist keine Eigenschaft, die die Grafikkarte allein bewegt: Jedes Bild rechnet das Layout neu und zeichnet, was darunter verrückt. Auf kurzen Seiten unmerklich. Auf sehr langen Seiten (Lehrplan mit allen Stufen) bei 4-fach gedrosseltem Prozessor einzelne 33-ms-Bilder, bei 2-fach nur das erste Bild (Aufbau des Inhalts, kommt auch ohne Animation). Gemessen mit Playwright, `Emulation.setCPUThrottlingRate`, rAF-Abstände. `content-visibility: auto` an den Karten halbierte die verworfenen Bilder bei 4-fach, wurde aber nicht übernommen: Safari hat keine Scroll-Verankerung, geschätzte Höhen springen dort beim Hochscrollen.
- Ein gemerkter Zustand (`shut`) statt `details.open` lief nach „Alles aufklappen“ auseinander: Der erste Tipp tat dann nichts.
- `bind:open` (Svelte) bleibt richtig: `open` ändert sich wie gewohnt, nur später beim Zuklappen.

## Übertragen

Reines DOM, kein Framework nötig. `motion.ts` liefert `CALM`, `EXIT_MS`, `exitEase`, `still()`; in einem anderen Projekt genügen die Feder-Funktion (`springAt`) und die Abfrage `prefers-reduced-motion`.

## Filme

- `filme/handy-lehrplan.mp4`: Einheit und Lektion auf- und zuklappen.
- `filme/handy-weitere-stufen-und-nachfragen.mp4`: „Weitere Stufen“ auf der Speicher-Seite, danach Nachfragen als Fenster aus dem Knopf (Variante Glasstück aus `fliessendes-fenster/`).
