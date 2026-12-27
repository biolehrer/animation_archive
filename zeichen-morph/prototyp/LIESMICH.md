# Morph geschriebenes Zeichen → Druckschrift (Entwurf 26.12.2026)

- morph.js: Abstandsfelder (EDT nach Felzenszwalb, Kanten wie tiny-sdf), Verschiebungsfeld per Demons-Registrierung
  (Gitter 16→32→64, je 40 Schritte, geglättet), Bild zur Zeit über fieldWarp (geschrieben bei x+t·v, gedruckt bei
  x−(1−t)·v, Felder gemischt, Kante bei 0).
- page.html: Probeseite (Varianten jetzt, fliessen, welle, feder, tusche), Schreiben wie Hanzi Writer (Mittellinie im
  Umriss), Zeiten wie IntroHanzi (Wort 1,5 s, Halten 350 ms).
- Start: `python3 -m http.server 8765` im Ordner mit page.html, data/strokes.js (aus hanzi-writer-data) und fonts/
  (npm-Paket lxgw-wenkai-webfont als Kaiti-Ersatz); Noto Serif CJK SC als Systemschrift. Filme: run.py / film.cjs.
- Messung (Desktop-Chromium, Zeichen 156 px): Vorbereitung ~35 ms je Zeichen, ein Bild ~3 ms je Zeichen (CPU).
- Verworfen: Mischen ohne Verschiebung (Striche reißen in der Mitte, v. a. 心-Haken in Song-Schrift), je Strich nach
  Schwerpunkt gleiten (dto.), Kante verdicken gegen Löcher (wirkt klecksig).

## Je Strich (26.12. nachmittags, Varianten mit „+“)
- assign(): optimaler Transport (Sinkhorn, Gitter 40, eps 0,0025) zwischen der Tinte der geschriebenen Striche und der
  Druckform; je Pixel der Druckform der Strich mit dem größten Anteil, kleine Splitter (< 25 % des größten Stücks) zum
  Zweitbesten, 1,5 px Überlappung, wo zwei fast gleich viel Anspruch haben (≥ 0,45) bekommen beide die Tinte.
- Je Strich eigenes Verschiebungsfeld (registerRegion, Start = Schwerpunktversatz), Vereinigung der Striche, mitten im
  Übergang leicht geglättet (SMOOTH 0,006·S) und weich vereinigt (SMIN 0,008·S).
- Grund: Bei der ganzen Form verschwand in 心 (Song) der rechte Punkt und wuchs aus dem Haken neu.
- Messung (Desktop, 156 px): Vorbereitung 30–210 ms je Zeichen (熊 am längsten), Bild ~3 ms.

## Zuordnung über die Mittellinien (26.12. abends, assignByMedians, Standard)
- Fläche als Maß für den Transport splitterte Striche (Song: dünne Waagerechte, dicke Senkrechte). Jetzt: Mittellinien
  der Strichdaten gegen das Skelett der Druckform (Zhang-Suen), gleich schwer je Länge, mit Richtung (Sinkhorn).
- Teile der Druckform ↔ Gruppen sich berührender Striche eins zu eins (ungarische Methode). Ein Teil eines einzelnen
  Strichs geht ganz an ihn; sonst Äste des Skeletts (an Kreuzungen getrennt) je ganz an einen Strich; kurze Sporne
  (Serifen) zum längsten Nachbarast; Gruppe ohne eigenes Teil bietet in ihrem besten Teil mit; kein Strich geht leer
  aus. Danach Tinte per Weg durch die Tinte (Chamfer) an den nächsten Ast.
- zuordnung-farben.png: je Zeichen links geschrieben, rechts Druckform, gleiche Farbe = gleicher Strich.
- Rest: 爱 und 熊 haben in Song-Schrift andere Bauteile; dort landen einzelne kleine Striche an einem Nachbarn.

## Wächst aus dem Strich (26.12. abends, Variante „wachsen“, Favorit)
- growFields(): geschriebenes Feld per Verschiebungsfeld in die Lage der Druckform zurückgeholt (A) und gedrucktes (B).
  Wo nur die Druckform Tinte hat, gilt für A der Weg durch die Tinte (Chamfer, geodesic) vom geschriebenen Strich aus;
  umgekehrt für B. Dadurch erscheint nichts als Insel, Fehlendes wächst vom Strich aus, Überzähliges zieht sich zurück.
- Messung islands() (neue Tinteninseln je 8 ms, Song + Kaiti, 10 Zeichen): vorher 爱 2, 家 1; jetzt 0.
- Verworfen: Pinselzug-Modell (Kapselkette entlang Mittellinie; deckt Song-Serifen nicht, Korrektur blendet ein) und
  Morph in Strichkoordinaten (s, n) entlang der Mittellinie (Risse und Strahlen an Biegungen und Enden).

## Strich als Ganzes, feste Rechengröße (26.12. abends, Variante „glatt“, Favorit)
- Fund 1: Bei 156 px Rechengröße sind die Haarstriche der Song-Schrift ~1 px dünn; die Zuordnung gab das Dach von 家
  dem Punkt darüber (bei 200/256 px richtig). Lösung: immer in fester Größe 256 px rechnen (setup-Option R), Anzeige skaliert.
- Fund 2: Die feine Demons-Registrierung passt die Formen fast deckungsgleich an; das Feld wird dabei so unruhig, dass
  Striche unterwegs zerreißen (Ende vom 提 in 我 löst sich ab und rutscht nach). Lösung: grobes, stark geglättetes Feld
  (levels [8,16], sigma 2) bewegt den Strich als Ganzes, danach nur kurze Feinanpassung (levels [32], 15 Schritte);
  den Rest der Form übernimmt das Mischen mit dem Weg durch die Tinte (growFields).
- Verworfen: Thin-Plate-Spline aus Mittellinien-Paaren (faltet an Ecken, Kleckse), auch als Startfeld.

## Strich als Band (26.12. abends, Variante „band“, Favorit)
- Jeder Strich = Mittellinie (48 Punkte, gleiche Bogenlänge) mit Breite links/rechts. Geschrieben: Mittellinie aus den
  Strichdaten, bis zum Tintenrand verlängert, Breiten per Strahl im Abstandsfeld des Strichs. Gedruckt: dieselbe
  Mittellinie über das grobe Verschiebungsfeld des ganzen Zeichens getragen, falls nötig auf den Schwerpunkt des eigenen
  Teils geschoben (Kandidat mit mehr Punkten in der eigenen Tinte gewinnt), an dessen Skelett herangezogen (≤ 8 % der
  Größe), geglättet; Breiten im ganzen Druckbild, Median über 5, gekappt bei 1,5 × 75-%-Wert.
- Bild zur Zeit p: Mittellinie gleitet mit BOUNCY, Breite mit ease; Bänder als Vielecke gefüllt. In den ersten und
  letzten 18 % wird das Abstandsfeld des Bands mit der genauen Form gemischt (kein Aufsetzen von Resten an fester Stelle,
  das gab Geisterlinien).
- Punkt k bleibt Punkt k: Nichts löst sich auf und wächst anderswo nach; Ergebnis 0 neue Inseln außer 爱 Song (1, klein).

## Band, dritte Runde (Filme 18, 19)

- Ablauf: Die Bewegung ist bei 78 % der Dauer (620 ms) fertig. Danach liegt das Band still, und der kleine Rest zur genauen Druckform wird per feiner Registrierung verformt (fieldWarp), nicht überblendet. So entstehen keine Doppellinien.
- Druck-Mittellinie: Die nur über das grobe Feld getragene Linie wird mit der an das eigene Skelett gezogenen verglichen. Liegt die getragene deutlich besser in der Tinte (mehr als 15 Prozentpunkte), gilt sie. Das behebt Fehlzuordnungen wie den linken Punkt von 宀 in 家 und das 冖 in 爱 (Song).
- Punkte bis 0,05·S neben der Tinte werden ins Abstandsfeld hineingeschoben, und die Breite hat eine Untergrenze von 2 px bei 256. Damit gibt es unterwegs keine Haarlinien mehr.
- Füllung: erst das ganze Vieleck, dann die Vierecke, ohne Rand. Das gibt keine Nähte und keine Sägezähne. Scheiben statt Vierecken ergaben Kleckse an Breitenspitzen und sind verworfen (setDisc({disc:true}) zum Ansehen).
- Prüfen: dband.cjs zeigt die Mittellinien und Breiten je Strich mit den Zuordnungspunkten, seq.cjs zeigt Einzelbilder bei S=256.

## Variante „netz“ (Filme 20, 21)

- Jeder Strich trägt ein Dreiecksnetz entlang seines Bandes: je Zeile außen links, Bandkante links, Bandkante rechts, außen rechts, dazu je eine Zeile über beide Enden hinaus. Der geschriebene Strich wird in das Netz der Anfangslage gespannt, sein Stück der Druckform in das Netz der Endlage. Beide gleiten mit dem Netz (Lage mit BOUNCY, Breite mit ease) und werden in Strichkoordinaten gemischt (Abstandsfelder, Gewicht ease). Serifen, Ecken und Hakenspitzen wachsen so unterwegs mit, und es gibt keine Schlussphase mehr.
- Aufteilung der Druckform: Jedes Pixel gehört zum Strich, dessen Endband am nächsten liegt und dessen Netz es trägt. Nahtstellen (bis 3 px) bekommen beide Striche. Der Rand des Netzes richtet sich je Zeile danach, wie weit die eigene Tinte reicht (MESH_NEED).
- Abtasten: Die Dreiecke werden in JS Pixel für Pixel abgetastet, mit Schwerpunktkoordinaten und bilinearem Lesen. Canvas-Clip mit drawImage gab Nahtlinien. Danach folgt ein 3×3-Graustufen-Schließen gegen Haarrisse. Ein Glätten des Abstandsfelds machte Kreuzungen grau und ist verworfen.
- Druck-Mittellinie: Die Enden werden entlang des Tintenkamms verlängert (ridgeExtend). Halt ist bei einem Knick; durch eine Kreuzung geht es nur, wenn der Strich danach in alter Breite weiterläuft.
- Rest: Wo zwei Striche einer Druckform ein gerades Stück teilen (豕-Querstrich in 家 Song), kann unterwegs ein kleiner Spalt aufgehen.
- In der App wäre das ein Dreiecksnetz in WebGL mit zwei Texturen, also billig. Im Prototyp kostet die Abtastung in JS einige ms je Bild.

## Landung (Filme 22, 23)

- Gemessen mit tail.cjs (Pixeländerung je Zeitschritt): Beim Umschalten vom Netz-Feld auf die echte Schrift (fillText) sprang das Zeichen noch ein Stück. Ursache: Schließen und Resampling verändern Ecken leicht, und der Abstand ist am Ende fast null.
- Abhilfe MESH_LAND = 0.25: In den letzten 25 % geht das Feld gleitend (ease) in das genaue Feld der Druckform über. Danach ist der Sprung 0, und das Ausschwingen der Feder ist schneller ruhig. Doppelkanten gibt es keine, weil das Netz dort schon fast deckungsgleich liegt.

## Keine Schnitte quer durch Striche (Filme 24, 25)

Bio sah unterwegs helle Linien quer durch einzelne Striche, die sich wieder schlossen. Ursachen und Abhilfen:

- An eckigen Druckbiegungen (心 unten in Song) schnitt die Druck-Mittellinie die Ecke ab. Im Netz lag die Drucktinte dann außen, die geschriebene innen, und dazwischen klaffte beim Mischen ein Loch. Abhilfe `MESH_CENTER = 2`: Die Druck-Mittellinie wird an Biegungen (Knick über ±4 Punkte > 20°, Enden ausgenommen) quer auf die Mitte der eigenen Tinte gelegt. Das wird je Strich nur übernommen, wenn das Netz in der Endlage die eigene Tinte danach noch trägt (an spitzen Haken wie in 戈 sonst Verlust). Die geschriebene Linie bleibt, wie sie ist (Hanzi-Writer-Mittellinien liegen schon richtig; mit Mittelung riss der 我-Haken in Kaiti).
- An engen Biegungen reichte die Innenseite des Netzes weiter als der Biegeradius, die Dreiecke falteten um. Abhilfe `MESH_BEND = 0.9`: Innenrand höchstens 0,9 × Radius.
- Ein falsch zugeteiltes Stück der Druckform (unteres Ende des 戈-Strichs in 我, Kaiti, ging an den Querstrich) wanderte mit dem falschen Strich. Abhilfe `MESH_OWN = 6` (vorher 16 px Eigenbereich).
- `needOf` nimmt die Richtung jetzt über dieselben ±3 Punkte wie das Netz (`MESH_NT`), sonst passen Endverlängerungen nicht.
- Verworfen: `MESH_WL` (Strafe nach der Lage im geschriebenen Zeichen) teilte Serifen und Punkte falsch zu; `MESH_STEP = 1` deckt Ecken besser, reißt aber Kaiti öfter; Felder vereinigen (`MESH_UNION`) füllte die Lücke nicht.
- Messung `cuts.py` / `cutsonly.py`: zählt je Bild (alle 20 ms) zusätzliche Tintenstücke gegenüber Anfang und Ende. Vorher 8 (Kaiti) + 14 (Song) Bilder mit Schnitt, jetzt 2 + 2 (nur winzige Krümel). Löcher in 爱 sind Berührungen zwischen Strichen, keine Schnitte.
- Zeile `prev: 1` zeigt die Fassung davor (Film 24).

## Dünne Querstriche, glatte Kanten (Filme 26, 27)

Bio (Kaiti besser als Song): noch Mini-Schnitte, manches unterwegs eckig.

- Dünne Song-Querstriche (豕 in 家) zerfielen in Stückchen: Die ans Skelett gezogene Druck-Mittellinie knickte am Ende in einen kreuzenden Strich ab, der Rest des Querstrichs ging an Nachbarstriche. `BAND_SHAPE`: Biegt die gezogene Linie deutlich anders ab als der geschriebene Strich (Summe der Richtungsänderung, Unterschied > 0,35 rad mehr als bei der nur getragenen Linie) und liegt die getragene kaum weniger in der Tinte (≥ −0,1), gilt die getragene.
- `MESH_CENTER = 7`: Druck-Mittellinien überall auf die Tintenmitte (Prüfung, dass das Netz danach alles trägt), geschriebene nur auf geraden Stücken (Knick < 0,2 rad). Danach Tintenverlust in der Endlage überall 0.
- `MESH_BLUR = 1`: Deckung je Bild leicht weichzeichnen (σ 1 px bei 256), dann die Rampe auf ~1 px zurückschärfen, erst dann Abstandsfeld. Nimmt Zipfel und Zacken; ohne Zurückschärfen wird die Kante weich (Abstandsfeld aus breiter Grauzone).
- Zeile `prev: 2` zeigt den Stand der Filme 24/25.

## Umriss je Strich, Variante `kontur` (Filme 28, 29)

Bio: wirkte noch wie mehrere Einzelteile, die sich untereinander schieben, nicht wie ein Strich, der in einen anderen morpht. Selbst angesehen, Ursachen in `netz`: (a) Stücke der Druckform hingen in vielschichtigen Zeichen am falschen Strich (身 in 谢, 戈 in 我, 匕 in 熊); (b) das Bild im Netz wird überblendet, also verschwinden Teile an einer Stelle und erscheinen an einer anderen (心-Haken lang geschrieben, kurz gedruckt).

Neu, ohne jedes Überblenden der Form:

- Druckform aufteilen (`regLabel`): feine Registrierung (Gitter 16/32/64, σ 1,2) legt die geschriebenen Striche auf die Druckform; jedes Tintenpixel geht an die nächste getragene geschriebene Mittellinie (`KONTUR_LINES`, Rückverfolgung durchs Feld, 12 Schritte). An Kreuzungen bekommen beide Striche das Pixel, wenn es näher als die halbe Strichbreite + 0,5 liegt. Bekommt ein Strich fast nichts (unter max(20 px, 15 % seines Skelett-Anteils), z. B. 心-Punkt rechts in Song), nimmt er seinen Skelett-Anteil, und seine Enden kommen aus diesem Anteil. Jedes Stück wächst 2,5 px in benachbarte Tinte, damit Nähte überlappen.
- Umriss je Strich (marching squares, größte Schleife) an zwei Ankern (Strichanfang, Strichende; nur Punkte im Umkreis von 10 px um das Mittellinienende, Wertung längs − 0,7 × quer) in zwei Seiten geteilt, jede Seite nach Bogenlänge auf 96 Punkte. Punkt i ↔ Punkt i, linear mit der Feder BOUNCY. Alle Striche als ein Pfad gefüllt (nonzero), dann Abstandsfeld; die letzten 25 % gleiten ins genaue Druckfeld (kein Sprung am Ende).
- Unterwegs Taubin-Glättung des Umrisses (λ 0,5 / μ −0,53, 2 Durchgänge, Stärke 4g(1−g)) und ein Schließen mit Radius 1,5 px (bei 156 px), damit an Berührungen zweier Striche keine Haarspalten blitzen (人 in Song).
- Messung: zusätzliche Tintenstücke je Bild (cutsonly.py) Song 0, Kaiti 0; `netz` hatte 3 Stücke und 67 Lochbilder. Sprung am Anfang und Ende 0 (tailk.cjs). Vorbereitung Desktop 70–225 ms je Zeichen (熊 am teuersten), ein Bild unter 1 ms je Zeichen.
- Verworfen: Taubin mit Stärke 3 (schwingt auf, Zacken).

## Spitzen kommen mit (Filme 30, 31)

Bio: Gerade in Song bewegte sich am Ende noch eine Spitze nach. Zwei Ursachen, gemessen mit kdiff.cjs (Umriss bei g = 1 gegen die Druckform) und tailk.cjs:

- Von jedem Stück wird nur die größte Schleife zum Umriss. Abgetrennte Krümel fehlten deshalb unterwegs und erschienen erst in der Landung als Spitze (linkes Ende des obersten Strichs in 爱, Ecke des 乛 in 学). `adoptOrphans` gibt jeden Krümel an das Nachbarstück, an dem er am längsten anliegt. Fehlende Drucktinte bei g = 1 in Song: 爱 128 → 42 px, 学 107 → 21 px.
- Die Form federte mit: Spitzen und Ecken schossen um 6,7 % über und zogen sich in den letzten 250 ms zurück. `KONTUR_SHAPE`: Nur die Lage des Strichs (Schwerpunkt) federt mit BOUNCY. Die Form folgt BOUNCY bis 2 − Scheitel und gleitet dann mit Steigung 0 genau auf 1, wenn die Feder am weitesten ausschlägt (`shapeEase`). Glätten und Schließen hängen an diesem Formfortschritt.
- Zeile `kprev: 1` zeigt den Stand der Filme 28/29.
