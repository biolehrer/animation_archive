# Gelee-Leiste

Die Markierung in Auswahlfeldern, Reitern und der Menüleiste (und der Knopf eines Stufen-Reglers) ist ein Tropfen aus Gelee: Man kann die Leiste antippen, den Tropfen greifen und ziehen oder mit Schwung wischen. Unterwegs zieht er sich in Fahrtrichtung lang und wird flacher, beim Bremsen wabbelt er nach, und wo er landet, läuft eine Welle durch die Knöpfe. Am Ende der Leiste prallt er nicht wie an Stahl ab: Er läuft ein paar Pixel über, die vordere Kante bleibt stehen, die hintere läuft nach, und ein Wulst läuft als Stoßwelle von der Wand durch ihn hindurch, innen schwächer als außen. Die Leiste gibt dort etwas nach, und am Android gibt es einen kurzen Stoß.

Der Code stammt aus Momozì 2 (Svelte 5, Stand 19.12.2026, PR #388 bis #391). Die Rechnung (`liquid.ts`, `shock.ts`, `jelly.ts`) läuft ohne DOM und Framework. `glide.ts` hängt sie an eine Leiste aus Knöpfen. `TextSizeSetting.svelte` zeigt denselben Tropfen als Knopf eines Reglers mit Stufen; es ist eine Vorlage und braucht Teile aus Momozì 2, die hier fehlen.

Film: [filme/handy.mp4](filme/handy.mp4). Jede Szene läuft in echtem Tempo, einige danach fünfmal langsamer; eine Szene im Dunkelmodus zeigt den Schatten am Wulst.

## Dateien

| Datei | Inhalt |
|---|---|
| `src/lib/liquid.ts` | Tropfen-Physik ohne DOM: `advance` (Federn, weiche Wände, zwei Kanten), `shapeOf`, `edgesOf`, `leanShift`, `wallShift`, `overrun`, `pickIndex`, `lensScale`, `frameStretch` und die Schleife `liquid(draw, landed, bumped)` |
| `src/lib/shock.ts` | Stoßwelle: `shockAt` (Dicke je Stelle und Zeit), `shockPath` (SVG-Umriss), `dropShadowOf` (box-shadow → drop-shadow), `shockWave(host)` (zeichnet sie im Element) |
| `src/lib/jelly.ts` | Feder-Kette für die Welle durch die Knöpfe (wie im Ordner [wackelleiste](../wackelleiste/)) |
| `src/lib/glide.ts` | An eine Leiste hängen: `glide`, `glideWith`, `glideTabs` (Svelte-Attachments), Gesten, Lupe, Farbe beim Ziehen, Welle, Leiste gibt nach |
| `src/lib/motion.ts`, `src/lib/haptics.ts` | Federn und `still()` („Bewegung reduzieren“); Vibrieren (`hapticBump` nach Stärke) |
| `src/glide.css` | Was die Leiste und der Tropfen an CSS brauchen (Farben `--accent`, `--accent-soft`, `--ink`, `--shadow-card`) |
| `src/components/TextSizeSetting.svelte` | Vorlage: Regler mit 5 Stufen, Knopf als Tropfen, Welle auch durch die rote Linie |
| `src/lib/*.test.ts` | Tests (`npm install && npm test`, Typen: `npm run check`) |

## So funktioniert es

- **Tropfen:** Lage `x` folgt dem Ziel mit einer Feder (Gleiten 0,42 s / Nachschwingen 0,24; am Finger 0,1 s / 0). Die Verformung `d` folgt einer Gelee-Feder (0,3 s / 0,55) zur Dehnung, die zum Tempo gehört (0,00024 je px/s, höchstens +42 %); gedehnt wird er flacher (`flatten` 0,55). Angehoben (unter dem Finger, unterwegs zu einem neuen Ziel) wächst er um 25 % und setzt sich auf dem letzten Drittel des Wegs (`landAt` 0,3). Rechenschritte 1/480 s.
- **Vorn und hinten:** Die Verformung sitzt hinten (`lean`, +1 rechts vorn, −1 links vorn, wechselt in 0,08 s ab 120 px/s). Die vordere Kante bleibt, wo sie ohne Verformung wäre; gedehnt zieht er einen Schweif, gestaucht holt der Schweif auf. Gezeichnet wird mit `leanShift`.
- **Weiche Wand:** eine halbe Platzbreite hinter dem äußersten Platz. Sie drückt nur die Kante, die in ihr steckt, zurück (1500 px/s² je px, gebremst mit 10 je px/s, solange sie hineinläuft) und staucht dabei den Tropfen (`give` 1). Auf dem Weg zum Endplatz zielt er 20 % seiner Breite hinter ihn, bis er anstößt (`aimPast`, `hit`): So kommt er mit Schwung an. Ergebnis: rund 5 bis 8 px Überlauf, vorn steht, hinten läuft nach, dann federt er ein Stück zurück.
- **Finger über das Ende:** Die Mitte folgt zäh (`overrun`, höchstens 12 % der Breite) und drückt sich in die Wand; losgelassen gleitet er zurück.
- **Anprall:** `liquid` meldet ihn (`bumped(side, v)`) mit dem Tempo davor. Dann: Stoßwelle im Tropfen, Welle durch die Knöpfe vom äußeren aus (80 % des Tempos als Stoß in die Feder-Kette), Leiste dehnt sich zur Seite (0,8 × Überlauf), Vibrieren (6 bis 28 ms).
- **Stoßwelle:** Ein Gauß-Wulst (Breite 26 % der Länge) wandert in 0,24 s von der Wandseite nach innen, baut sich in 0,03 s auf und verebbt mit 0,15 s; höchstens 50 % dicker, voll ab 1400 px/s. Gezeichnet als SVG-Pfad im Tropfen in seiner Farbe (Ecken nach Winkel abgetastet), nur solange die Welle läuft. Den Schatten trägt dann das SVG als `drop-shadow` (Unschärfe halbiert, sonst wirkt er weicher als `box-shadow`), das Element selbst hat solange keinen. Kleine Elemente bekommen `boost` (Knopf 1,8, Linie 3,5).
- **Gesten:** `touch-action: pan-y` auf der Leiste, Ziehen erst ab 8 px seitlich, senkrecht scrollt die Seite. Greift man den Tropfen, hebt er sich sofort; zieht man, färbt sich der Knopf darunter schon (`.under`), an jedem neuen Knopf eine Rast. Losgelassen landet er dort, wohin sein Schwung trägt (`pickIndex`, 0,1 s), und klickt den Knopf; der Klick, den der Browser nach dem Ziehen schickt, wird geschluckt.
- **Lupe:** Knöpfe unter dem angehobenen Tropfen bis 16 % größer (`lensScale`). Leiste gegriffen 1,5 % größer.
- **Menüleiste am Handy:** In Ruhe eine kleine Pille hinter dem Symbol, angehoben wächst der Tropfen über den ganzen Reiter (`lens`); an der Wand wächst er nach innen (`wallShift`).

## Verworfen (und warum)

- **Glas-Look** (durchscheinend, Lichtkante, Unschärfe dahinter): wirkte „total billig“. Angehoben nur ein kräftigerer Schatten.
- **Gummiband an den Enden:** zu weich, kein Anprall.
- **Harte Wand mit Rückprall** (Geschwindigkeit × 0,35 zurück, Stauchung als Stoß auf die Gelee-Feder): wirkte wie eine „undurchdringbare Stahlwand“, der Tropfen ploppte nur auf.
- **Symmetrische Stauchung:** Beide Kanten wanderten zur Mitte, das las sich wieder als Ploppen. Erst `lean` (vorn bleibt) gab das Gefühl von vorn und hinten.
- **Mehr Überlauf** (wall 900, aimPast 0,35, Finger-Überlauf 22 % bis 30 %): Der Tropfen ragte über die Karte hinaus, weil die Leiste ihn mitskaliert.

## Stolperfallen

- Die Leiste wird per `transform: scale` gedehnt, der Tropfen ist ihr Kind und wandert mit. Überlauf des Tropfens plus Dehnung der Leiste zusammen klein halten.
- Ein Tipp nahe am Platz startet keine Reise: Endet `held`, entscheidet `liquid.set` (weit: angehoben hinüber, nah: sofort setzen und `landed`), sonst bleibt der Tropfen angehoben hängen.
- Vor dem Endplatz würde die Feder sanft abbremsen und kaum anstoßen; darum zielt er hinter die Wand, bis `hit` gesetzt ist.
- Schatten zurück ans Element ohne Übergang (erst `transition: none`, Reflow, dann zurück), sonst blendet er sichtbar ein.
- Filmen mit falscher Uhr (requestAnimationFrame und `performance.now` ersetzt): Web Animations laufen sonst in Echtzeit weiter. In jedem Schritt alle `document.getAnimations()` pausieren und `currentTime` mitzählen.

## Übertragen

Die Rechnung braucht nur eine rAF-Schleife und `performance.now`. Für ein anderes Framework: Element für die Markierung anlegen, `liquid(draw, landed, bumped)` erzeugen, in `draw` aus `shapeOf`, `leanShift` und `wallShift` ein `transform` setzen, Ziele mit `set({ x, w, lo, hi, held, lift })` geben und bei `bumped` `shockWave(element).hit(side, v)` rufen.
