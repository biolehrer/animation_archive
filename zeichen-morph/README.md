# Zeichen-Morph

Ein chinesisches Zeichen schreibt sich Strich für Strich (Hanzi Writer) und verformt sich danach in die Druckschrift des Geräts. Es wird nicht übergeblendet: Jeder geschriebene Strich verschiebt sich, wird dicker oder dünner und nimmt die Ecken, Serifen und Haken der Schrift an, alles in einem Zug. Die Lage federt leicht ein, die Form gleitet ohne Überschwingen in die Schrift, und am Ende steht die echte Schrift da, ohne Sprung.

Der Übergang wird für jedes Zeichen zur Laufzeit gerechnet, ohne vorbereitete Daten je Zeichen. Er braucht nur die Strichdaten (Make Me a Hanzi, Paket `hanzi-writer-data`) und die Systemschrift, die der Browser ohnehin zeichnet.

Herkunft: Momozì 2 (Dezember 2026), Stand momozi-v2 PR #537. Eingesetzt auf der Karte „Neues Wort“: Das große Zeichen schreibt sich selbst und morpht danach in die Druckschrift.

## Wie es funktioniert

Rechnung ohne DOM in `src/ink-morph/` (läuft im Web Worker und in Tests), Anzeige in `player.ts` (WebGL), Ablauf auf der Karte in `vorlage/IntroHanzi.svelte`.

1. **Rastern** (`raster.ts`, `place.ts`): Beide Fassungen kommen in ein festes Raster von 256 × 256 Pixeln. Die geschriebene wird aus den SVG-Umrissen der Strichdaten gefüllt (eigener Rasterer mit genauem Flächenanteil je Pixel, kein Canvas, damit er im Worker läuft), und zwar genau dort, wo die Karte das geschriebene Zeichen über das gedruckte legt (`ink-fit.ts` misst die Tintenrahmen beider Fassungen). Die Druckschrift zeichnet die Seite per `fillText` in eine Canvas und schickt nur die Deckung (0…1) in den Worker. Vektor-Umrisse der Systemschrift braucht man nicht, und man kommt im Browser auch nicht an sie heran.
2. **Abstandsfelder** (`field.ts`): Aus beiden Deckungen werden Abstandsfelder (negativ in der Tinte, Kante bei 0; EDT nach Felzenszwalb & Huttenlocher). Dazu kommt ein grobes Verschiebungsfeld des ganzen Zeichens per Demons-Registrierung.
3. **Welcher Teil der Druckform zu welchem Strich gehört** (`skeleton.ts`, `centerlines.ts`):
   - Das Skelett der Druckform (Zhang-Suen) wird an Kreuzungen in Äste zerlegt.
   - Die Mittellinien der geschriebenen Striche beanspruchen die Äste per optimalem Transport (Sinkhorn), gleich schwer je Länge und mit Richtung. So zählt die Länge eines Strichs, nicht seine Dicke (Song-Schrift: dünne Waagerechte, dicke Senkrechte).
   - Teile der Druckform ↔ Gruppen sich berührender Striche werden eins zu eins zugeordnet (ungarische Methode). Ein Ast geht ganz an einen Strich, kurze Sporne (Serifen) an den Nachbarast, kein Strich geht leer aus.
   - Je Strich entsteht eine gedruckte Mittellinie: die geschriebene, über das grobe Feld in die Druckform getragen und ans eigene Skelett gezogen. Sie hat gleich viele Punkte wie die geschriebene (48).
4. **Umriss je Strich** (`kontur.ts`):
   - Die Druckform wird per feiner Registrierung und der nächsten getragenen Mittellinie auf die Striche aufgeteilt. Abgetrennte Krümel gehen an das Nachbarstück, an dem sie am längsten anliegen.
   - Der Umriss jedes geschriebenen Strichs und der seines Druckstücks werden an Strichanfang und -ende in zwei Seiten geteilt, jede Seite nach Bogenlänge auf 96 Punkte. Punkt i wandert zu Punkt i.
   - Alle Umrisse eines Bildes werden zusammen als eine Fläche gefüllt (nonzero). Unterwegs glättet Taubin die Umrisse (schrumpft nicht), und ein Schließen mit 1,5 px nimmt Haarspalten, wo zwei Striche sich berühren.
5. **Ablauf und Prüfung** (`morph.ts`):
   - Die Lage (Schwerpunkt) jedes Strichs federt mit `BOUNCY`. Die Form folgt der Feder bis kurz vor 1 und gleitet dann mit Steigung 0 genau auf 1, wenn die Feder am weitesten ausschlägt (`shapeEase`). So schießen Spitzen nicht über und ziehen sich nicht zurück.
   - Im letzten Viertel geht das Feld gleitend in das genaue Feld der Druckschrift über. Am Ende springt nichts.
   - Alle Bilder werden vorab gerechnet (60 je Sekunde) und geprüft. Zerfällt ein Bild in mehr Tintenstücke als Anfang und Ende (ein Strich reißt durch), fehlt am Ende Drucktinte oder bleibt ein Strich ohne Gegenstück, wird eine zweite Zuordnung versucht. Hält auch die nicht, wird übergeblendet.
6. **Worker und Anzeige** (`worker.ts`, `client.ts`, `player.ts`):
   - Bis zu drei Worker rechnen die Zeichen eines Wortes nebeneinander, während Hanzi Writer schreibt.
   - Die Bilder gehen als 8-Bit-Abstandsfelder in einem Atlas zurück. Der Player lädt sie einmal als Textur, mischt je Bildschirmbild zwei benachbarte Bilder und zieht die Kante mit einem Gerätepixel Weichheit. So bleibt der Umriss in jeder Größe scharf, und während des Morphs wird nichts mehr gerechnet oder hochgeladen.
7. **Übergaben auf der Karte** (`vorlage/IntroHanzi.svelte`): Hanzi Writer (SVG), Morph-Bild und echte Schrift liegen je nach Gerät um Bruchteile eines Pixels auseinander. Darum blendet jede neue Fassung 60 ms über der alten ein, und erst dann blendet die alte darunter aus. Die Deckkraft setzt der Ablauf Bild für Bild im selben `requestAnimationFrame` wie der Morph. Am Ende liegt die Schrift per `z-index` oben.

Bei „Bewegung reduzieren“, ohne Worker oder WebGL, wenn das Rechnen zu lange dauert oder die Prüfung durchfällt, wird wie früher übergeblendet.

## Werte

| | Wert |
|---|---|
| Rechenraster | 256 × 256 px, Schrift 0,86 der Seite (alle Werte sind darauf abgestimmt; nicht an die Anzeigegröße koppeln) |
| Morph | 620 ms; `BOUNCY` (`spring(0.38, 0.35)`) auf diese Dauer gedehnt, Form nach `shapeEase` |
| Landung | letzte 25 % gleitend (smoothstep) ins genaue Feld der Druckschrift |
| Bilder | 60 je Sekunde vorab gerechnet, Anzeige mischt dazwischen; Atlas mit 8 Kacheln je Zeile, 16 Stufen je Pixel Abstand (128 = Kante) |
| Mittellinien | 48 Punkte; Skelett zieht bis 8 % der Rastergröße an, Punkte neben der Tinte bis 5 % hineinschieben |
| Umriss | 96 Punkte je Seite; Taubin λ 0,5 / μ −0,53, 2 Durchgänge, Stärke 4·g·(1−g); Schließen 1,5 px (bei 156 px, skaliert) |
| Registrierung | grob Gitter 8/16/32, σ 1,5 (ganzes Zeichen); fein 16/32/64, σ 1,2 (Aufteilen der Druckform) |
| Sinkhorn | Schritt 2, ε 0,0018, Richtungsgewicht 0,004, 150 Durchgänge |
| Karte „Neues Wort“ | Laden höchstens 700 ms, sonst gleich Druckschrift; fertig geschriebenes Wort steht 350 ms; Morph darf danach noch 800 ms rechnen, sonst Überblenden; Übergaben je 60 ms; Druckschrift-Überblendung `FADE_MS` (150 ms) |

Gemessen: Von allen 1.940 Zeichen aus HSK 1–6 (jedes angezeigte Bild geprüft) morphen in Kaiti 99,2 %, in Song 97,4 %; der Rest blendet über. Rechenzeit am PC etwa 0,6 s je Zeichen im Worker (der dünn besetzte Sinkhorn brachte ~3×). Ein Bild anzeigen kostet fast nichts.

## Verworfen

Der Weg dahin ging über viele Runden; jede Stufe behob, was der Nutzer an der vorigen sah. Einzelheiten und Messungen stehen in `prototyp/LIESMICH.md`.

- **Nur Überblenden** (der Ausgangspunkt): kein Morph, das Zeichen tauscht nur die Fassung.
- **Felder ohne Verschiebung mischen** und **je Strich nach Schwerpunkt gleiten**: Striche reißen in der Mitte (心-Haken in Song). Kante verdicken gegen Löcher wirkt klecksig.
- **Ganze Form per Verschiebungsfeld** (Demons, „Fließen“): Ein Strich verschwindet und wächst aus einem anderen neu (rechter Punkt von 心). Felder-Morphs mischen Tinte, statt Punkte zu bewegen; das kann grundsätzlich nicht aussehen wie ein Strich, der sich verformt.
- **Zuordnung per Transport nach Fläche**: teilt Song-Striche (Dicke ungleich), Bruchteile eines Strichs splittern ab und gehen in einen anderen.
- **„Wachsen“** (fehlende Tinte wächst auf dem Weg durch die Tinte): keine Inseln mehr, aber halbe Striche verschwinden und werden aus der anderen Hälfte neu gezogen.
- **„Band“** (Strich als Mittellinie mit Breiten): Ecken und Serifen ploppen am Ende auf.
- **„Netz“** (Dreiecksnetz je Strich, Bild hineingespannt): Teile verschwinden hier und erscheinen dort, weil das Bild im Netz überblendet wird; Stücke hingen am falschen Strich. Wirkte „wie mehrere Einzelteile, die sich untereinander hinschieben“.
- **Form federt mit**: Spitzen schossen 6,7 % über und zogen sich am Ende zurück („Nachjustierer“).
- **Thin-Plate-Spline** aus Mittellinien: faltet an Ecken. **Pinselzug aus Kapseln**: deckt Song-Serifen nicht. **Morph in Strichkoordinaten**: Risse an Biegungen.
- Varianten für den Charakter des Übergangs (Fließen, Welle in Strichfolge, Einrasten federnd, nasse Tusche): gewählt wurde „federnd“, weil es zu den übrigen Federn der App passt.

## Stolperfallen

- **Rechengröße fest halten.** Die Zuordnung hängt von der Größe ab: Bei 156 px sind Song-Haarstriche ~1 px, und das Dach von 家 ging an den Punkt darüber. Immer 256 px rechnen, die Anzeige skaliert.
- **Feine Registrierung zerreißt Striche unterwegs** (提 in 我). Bewegen mit grobem, geglättetem Feld, fein nur zum Aufteilen.
- **Glätten des Verschiebungsfeldes** nur mit endlichem Außenwert (nicht 1e20), sonst wird alles unendlich.
- **Nur die größte Schleife** je Druckstück wird Umriss. Abgetrennte Krümel müssen ans Nachbarstück, sonst erscheinen sie erst in der Landung als Spitze (爱, 学 in Song).
- **Druck-Mittellinie** knickt am Ende gern in einen kreuzenden Strich ab (豕 in 家, Song). Dann gilt die nur getragene Linie, wenn ihre Biegung besser zum geschriebenen Strich passt.
- **GLSL:** `half` ist ein reservierter Name. Der Shader kompiliert dann nicht, und der Player gibt still `null` zurück.
- **Halbe Pixel:** Die Canvas des Players liegt auf ganzen Gerätepixeln (sonst rastet der Browser sie selbst ein und das Bild springt um bis zu einen halben Pixel); den Rest verschiebt der Shader (`shift`).
- **Harte Wechsel ruckeln**, weil Hanzi Writer, Morph und Schrift je nach Pixeldichte 0,2–0,6 CSS-px auseinander liegen (Chrome, nicht konstant). Darum die 60-ms-Übergaben oben.
- **Absolute Canvas liegt über der Schrift im Fluss**: Schrift am Ende per `z-index` nach oben holen.
- **`BOUNCY.ms` ist 410**: Der Morph läuft bewusst gedehnt auf 620 ms. Wer `BOUNCY` ändert, ändert auch den Morph.
- **Filme**: CSS-Übergänge laufen im Film mit falscher Uhr in Echtzeit weiter und täuschen Sprünge vor. Deckkraft darum Bild für Bild im selben Ablauf setzen; die Bildrate misst man in Echtzeit.
- Systemschriften: Apple-Geräte zeichnen Kaiti, Android und PC meist Song oder eine serifenlose Ersatzschrift. Kaiti liegt näher an der Handschrift und morpht besser. Zum Testen im Container: npm-Paket `lxgw-wenkai-webfont` als Kaiti-Ersatz, `fonts-noto-cjk` für Song.

## Übertragen

- `src/ink-morph/` ist reines TypeScript ohne DOM, bis auf `client.ts` (Web Worker) und `player.ts` (WebGL 1). Aus `motion.ts` braucht es nur `BOUNCY` (`spring`, `springAt`); in einem anderen Projekt genügt eine gedämpfte Feder mit denselben Werten. `ink-fit.ts` legt das geschriebene Zeichen auf das gedruckte.
- `vorlage/IntroHanzi.svelte` ist die Karte aus Momozì 2 als Vorlage (Svelte 5). Sie importiert weitere Teile der App (Strichdaten laden, Tempo, Tonfarben), die hier nicht liegen; für den Morph wichtig sind `prepareMorph` (Druckschrift rastern, Auftrag an den Worker) und der Ablauf in Bildern nach dem Schreiben.
- Der Worker wird mit `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` gestartet (Vite). Andere Bundler brauchen ihre eigene Schreibweise.
- `npm install && npm test` läuft die Tests (Rastern, Abstandsfelder, Lage des Rasters, Morph von 人 ohne Schnitt, Tintenrahmen, Federn); `npm run check` prüft die Typen.
- `prototyp/` ist die Probeseite aus der Abstimmung (`page.html`, `morph.js`, alle Varianten von „jetzt“ bis „kontur“ zum Umschalten), mit Filmwerkzeug (`film.cjs`) und Schnittmessung (`cuts.py`). Start: `fonts/` mit dem Paket `lxgw-wenkai-webfont` anlegen, dann `python3 -m http.server 8765` im Ordner. Die App-Fassung in `src/` trifft dieselben Entscheidungen wie die Variante „kontur“.

## Filme

- `filme/app-kaiti.mp4`, `filme/app-kaiti-langsam.mp4`: Karte „Neues Wort“ in der App (谢谢), Kaiti wie auf Apple-Geräten, echt und langsam.
- `filme/app-ersatzschrift.mp4`, `filme/app-ersatzschrift-langsam.mp4`: dasselbe mit serifenloser Ersatzschrift (wie auf manchen Android-Geräten).
- `filme/prototyp-einrasten.mp4`: die abgenommene Fassung im Prototyp, zehn Zeichen in Kaiti und Song, echt und 4× langsamer.
- `filme/prototyp-vorher-nachher.mp4`: letzte Runde, vorher (Form federt mit, Spitzen rutschen nach) und nachher.
