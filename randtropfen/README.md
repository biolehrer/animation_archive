# Randtropfen

Ein Hinweis bildet sich wie ein Wassertropfen aus dem Bildschirmrand, ähnlich wie bei der Action-Taste am iPhone, und wird zur Pille mit Pfeil und Text. In Momozì 2 erscheint er, wenn man die Schriftrolle über ihr Ende hinauszieht („Nächste Rolle“ / „Vorige Rolle“). Ist weit genug gezogen, läuft die Farbe als Welle durch die Pille, und sie zeigt „Loslassen“.

Der Code stammt aus Momozì 2 (Svelte 5, Stand 18.12.2026). Dort ist er seit dem 19.12.2026 wieder entfernt: Die Animation gefiel, aber die Geste (über das Ende einer Scrollfläche weiterziehen) fühlte sich in der Bedienung nicht sauber an, und Pfeile reichten. Für andere Auslöser (Knopf halten, Wischen am Bildschirmrand) bleibt der Tropfen brauchbar; die Lehren zur Bedienung stehen unter Stolperfallen. Die Rechnung (`drop.ts`) läuft überall unverändert. Die Darstellung steht in `PullDrop.svelte`. Sie braucht ein `Icon`-Bauteil, das hier fehlt (Pfeil, Haken), und die Farben `--surface`, `--u` (Akzent), `--unit-ink` (Schrift auf dem Akzent) und `--shadow-float-filter`.

Filme: [filme/handy.mp4](filme/handy.mp4) und [filme/ipad.mp4](filme/ipad.mp4). Zuerst wird halb gezogen und zurückgenommen, dann ganz gezogen und losgelassen, zuletzt kurz angezogen. Sie laufen mit 25 Bildern pro Sekunde, am Gerät läuft es flüssiger.

## Dateien

| Datei | Inhalt |
|---|---|
| `src/lib/drop.ts` | Form ohne DOM: `dropShape` (Form zum Anteil des Wegs), `dropStretch` (Trägheit bei gleicher Fläche), `dropAttached` (hängt der Hals noch?), `dropField`, `dropPath` (SVG-Pfad), `springStep` (Federschritt) |
| `src/lib/motion.ts` | Federn und Übergänge (`CALM`, `EXIT_MS`, `still()` für „Bewegung reduzieren“) |
| `src/components/PullDrop.svelte` | Darstellung: Federn je Bild, SVG-Form, Schrift, Welle, Anschwellen |
| `src/components/EdgeDrop.svelte` | Variante Knopf aus dem Rand: bildet sich von selbst, Tipp mit Welle (siehe unten) |
| `src/lib/drop.test.ts` | Tests der Rechnung (`npm install && npm test`) |

## So funktioniert es

- **Eingabe:** der Anteil des Wegs `share` (0 bis 1), die Seite und `ready` (Loslassen gilt). In Momozì 2 zählen die ersten 40 px Zug nicht, danach reichen 150 px. Gegen versehentliches Auslösen beim schnellen Wischen gilt `ready` erst, wenn die Rolle vor dem Aufsetzen 300 ms am Rand stand und der Finger weit genug gezogen 150 ms ruhig bleibt (langsamer als 0,5 px/ms). Lässt er im Schwung los, passiert nichts (`PULL_GUARD` in `roll.ts` von Momozì 2).
- **Form als Abstandsfeld:** Der Rand ist eine Halbebene, der Tropfen eine Kapsel (Pille). Beide werden mit einem weichen Minimum (polynomielles smooth-min, Stärke `melt`) zu *einer* Form vereinigt. So gibt es nie zwei Objekte, die sich überblenden: Die Wölbung im Rand wird zum Hals, der Hals wird dünn und reißt, und die Kapsel streckt sich zur Pille. Der Umriss wird je Stelle längs der Achse per Bisektion gesucht (90 Stützstellen, zur Spitze hin dichter) und als SVG-Pfad gezeichnet.
- **Ablauf über den Anteil** (`DROP`): bis 0,4 wächst der Radius; ab 0,2 löst sich die Kapsel vom Rand und ist bei 0,74 frei; ab 0,4 streckt sie sich zur Pille, fertig bei 0,94; die Verschmelzung nimmt ab 0,4 ab und ist bei 0,8 weg. Der Hals reißt bei etwa 0,7, also vor „Loslassen“.
- **Federn je Bild** (requestAnimationFrame, 4-ms-Unterschritte): Der gezeigte Anteil folgt dem Finger über eine Feder, darum fließt der Tropfen beim Zurückziehen und Loslassen weich in den Rand zurück.
- **Trägheit:** Schnell gezogen wird der Tropfen länger und dünner (14 px je Anteil/s, −8 bis +22 px), die Fläche bleibt gleich.
- **Abriss:** In dem Bild, in dem der Hals reißt, bekommt eine Wabbel-Feder einen Stoß. Der Tropfen schnellt vor und wabbelt nach. Fließt er wieder an, gibt es einen halb so starken Ruck zurück.
- **Abheben:** Erst der gelöste Tropfen bekommt Schatten, als Rechteck unter der Pille. Ein Schatten auf dem ganzen Pfad würde am Rand sichtbar.
- **Schrift:** Pfeil und Text tauchen erst im gelösten Tropfen auf, klein, unscharf und blass in seiner Mitte. Sie wachsen gleichmäßig mit ihm (Anteil 0,58 bis 0,8) und werden nie größer als er.
- **Bestätigung (Welle):** Ist weit genug gezogen, wächst ein Kreis in der Akzentfarbe vom Pfeil aus durch die Pille, beschnitten auf ihre Form (Feder 0,42 s). Die Schrift liegt doppelt übereinander, die helle Kopie ist auf denselben Kreis beschnitten (`clip-path: circle()`) und wechselt so genau an der Kante der Welle die Farbe. Gleichzeitig wird aus dem Pfeil ein Haken, „Loslassen“ blendet unscharf ein, und die Pille schwillt kurz an (gut 5 %).
- **Nach dem Loslassen** behält der Tropfen Text und Farbe, bis er im Rand verschwunden ist. Die Farbe wird beim Ziehen vom Elternelement gelesen und festgehalten, weil die nächste Rolle eine andere Akzentfarbe mitbringt.

## Variante „Knopf aus dem Rand“ (Zurück zu Momo)

In Momozì 2 seit dem 19.12.2026 (PR #399): Wischt man die Station, an der Momo sitzt, aus dem Bild, bildet sich am Rand der Rolle ein Tropfen mit Momo und dem Namen der Station; ein Tipp holt sie zurück. Film: [filme/zurueck-zu-momo.mp4](filme/zurueck-zu-momo.mp4) (hell und dunkel, echtes Tempo, dann langsam).

- **Auslöser ohne Finger:** `side` (linker oder rechter Rand oder keiner). Der Anteil folgt dem Ziel 0 oder 1 mit einer etwas langsameren Feder (0,75 s, Nachschwingen 0,12), damit man Wölbung, Hals und Abriss sieht. Abriss-Ruck, Trägheit, Schatten und Schrift wie beim Ziehen.
- **Flachere Wölbung:** `dropShape(p, size, melt)` mit `melt` 2,6 statt 3,4, weil die Pille nah an der Unterkante der Fläche sitzt; sonst hinge die Wölbung darüber hinaus. Pille 34 px hoch, 22 px vom Rand, 26 px über der Unterkante.
- **Tipp:** Welle der Einheitsfarbe vom Pfeil aus und Anschwellen wie bei „Loslassen“. Der Tropfen bleibt stehen, bis die Welle fast durch ist (85 %), und fließt erst dann mit der Farbe zurück in den Rand. Die Aktion (Rolle gleitet zurück) startet sofort.
- **Seitenwechsel:** Wird der Knopf am anderen Rand gebraucht, fließt er erst ganz in den alten Rand zurück und bildet sich dann am neuen.
- **Treffer:** ein unsichtbarer echter Knopf an der Stelle der fertigen Pille (Tastatur, Screenreader), erst antippbar, wenn der Tropfen fast gelöst ist.

## Abgestimmte Werte

| Was | Wert |
|---|---|
| Pille | 44 px hoch, 12 px Abstand zum Rand |
| `DROP` | swell 0,4 · leave 0,2 · free 0,74 · stretch 0,4 · long 0,94 · melt 3,4 · thin 0,4 · dry 0,8 · sunk 1,2 |
| Feder Anteil | response 0,38 s, bounce 0,22 |
| Feder Breite der Pille | 0,3 s, bounce 0,2 |
| Wabbeln (`WOB`) | response 0,42 s, bounce 0,55, Stoß 220 px/s |
| Trägheit (`LAG`) | 14 px je Anteil/s, −8 bis +22 px |
| Welle (`WAVE`) | response 0,42 s, ohne Nachschwingen, Radius bis Pillenlänge + 30 px |
| Anschwellen (`POP`) | response 0,35 s, bounce 0,5, Stoß 1,1/s |
| Schatten (`--shadow-float-filter`) | hell: `drop-shadow(0 6px 10px rgb(60 42 20 / 0.14)) drop-shadow(0 1px 3px rgb(60 42 20 / 0.08))`; dunkel: `drop-shadow(0 6px 12px rgb(0 0 0 / 0.5)) drop-shadow(0 1px 3px rgb(0 0 0 / 0.3))` |

## Verworfen (und warum)

- **Pille, die einblendet und wächst:** kein Tropfen, nichts bildet sich aus dem Rand.
- **Flache Wölbung (so hoch wie die Pille):** gleitet nicht weich heraus. Die Wölbung braucht zwei- bis dreimal die Höhe der Pille und muss tangential in den Rand übergehen.
- **Form aus Teilen (Körper, Hals, Fuß, aneinandergesetzt):** Spitzen und Hörner an den Nahtstellen, und es wirkt wie zwei Objekte. Erst das Abstandsfeld mit weichem Minimum ergibt eine Form.
- **Text, der schon da ist und freigelegt wird:** ergibt keinen Sinn. Er soll sich mit dem Tropfen bilden. Ungleichmäßig gestauchter Text sah auch schlecht aus.
- **Farbe umschalten oder über die Zeit überblenden:** Ein harter Wechsel springt. Bei der Überblendung von Hell auf Akzent verschwindet die Schrift in der Mitte (gleiche Helligkeit wie die Fläche).
- **Farbe läuft mit dem Finger vom Rand her in die Pille:** gefiel nicht.
- **Pille bleibt hell, nur Anschwellen und Haken:** viel zu unauffällig.
- **Weitere Entwürfe:** dunkle Pille („Tinte“), farbiger Rand mit Ring nach außen („Puls“), kräftiges Wabbeln mit rundem Haken („Klecks“). Gewählt wurde die Welle.

## Stolperfallen

- **Was zusammenpassen muss, im selben Bild setzen:** Form, Schrift und Welle werden alle im selben requestAnimationFrame-Schritt berechnet. Ein Teil per CSS-Übergang und ein anderer per rAF driftet auseinander.
- **Schatten nur auf die gelöste Pille,** nie auf den Pfad: Am Rand sähe man sonst eine Kante.
- **Abriss erkennen:** `dropAttached` tastet das Feld längs der Achse ab. Nur der Wechsel von „hängt“ zu „frei“ bei positivem Tempo löst den Stoß aus, sonst wabbelt es auch beim Zurückziehen.
- **SVG-Farbverläufe:** `stop-color="var(--x)"` als Attribut funktioniert nicht, Variablen nur über `style`.
- **Eigene Variable überschreiben und wieder lesen:** Wer `--u` am eigenen Element setzt, muss die Farbe vom Elternelement lesen, sonst liest er nur sich selbst.

- **Bedienung über das Scroll-Ende:** Schnelle Wische lösten aus Versehen aus. Ein Schutz mit kurzem Halten (150 ms, unter 0,5 px/ms) machte die Geste fast unbenutzbar, ein lockerer (nur ab 1,2 px/ms gilt ein Wisch, Fläche 250 ms am Rand) fühlte sich immer noch nicht sauber an. Zeiten aus Touch- und Scroll-Ereignissen nicht mischen (`event.timeStamp`), sondern `performance.now()` nehmen.

## Übertragen auf ein anderes Projekt

- `drop.ts` übernehmen. `dropShape(anteil, { width, height, gap })` liefert die Form, `dropPath(form, randX, seite, mitteY)` den SVG-Pfad.
- Im eigenen Bauteil je Bild: Anteil, Breite, Wabbeln, Welle und Anschwellen mit `springStep` federn; Form strecken (`dropStretch`), Pfad zeichnen, Schrift über Mitte und Größe der Kapsel legen.
- In nativen Apps lässt sich dieselbe Rechnung je Bild ausführen und als Pfad zeichnen (CAShapeLayer, Compose Path). Die Welle ist dort eine Kreismaske auf der Pille und auf der hellen Schriftkopie.
