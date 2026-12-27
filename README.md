# Animations-Archiv

Fertig abgestimmte Animationen zum Wiederverwenden in späteren Projekten. Jede Animation liegt in einem eigenen Ordner mit dem Code, einer Beschreibung, den abgestimmten Werten, dem, was verworfen wurde (und warum), den Stolperfallen und kurzen Filmen.

| Ordner | Was | Herkunft | Technik |
|---|---|---|---|
| [fliessendes-fenster](fliessendes-fenster/) | Ein Knopf fließt wie aus einer Flasche zu seinem Fenster auf und wieder zurück, der Inhalt verformt sich mit; Varianten Glasstück für Listenzeilen und Einzelknopf für große Fenster | Momozì 2, Dezember 2026 | TypeScript, Svelte 5, SVG, Web Animations |
| [wackelleiste](wackelleiste/) | Eine Reihe von Knöpfen als weiche Feder-Kette: Nachbarn rutschen in Lücken, dehnen sich und schwingen abklingend nach | Momozì 2, Dezember 2026 | TypeScript, Web Animations |
| [randtropfen](randtropfen/) | Ein Hinweis bildet sich wie ein Wassertropfen aus dem Bildschirmrand, wird zur Pille und bestätigt mit einer Farbwelle; auch als Knopf, der sich von selbst aus dem Rand bildet | Momozì 2, Dezember 2026 | TypeScript, Svelte 5, SVG (Abstandsfeld) |
| [gelee-leiste](gelee-leiste/) | Markierung in Auswahlfeldern und Menüleiste als Gelee-Tropfen zum Tippen, Ziehen und Wischen; weicher Rand mit Stoßwelle beim Anprall; Seiten gleiten beim Wischen der Menüleiste mit (am Handy seitlich, an der Leiste links hoch und runter) | Momozì 2, Dezember 2026 | TypeScript, Svelte 5, SVG, Web Animations |
| [handrolle](handrolle/) | Eine Schriftrolle rollt ruhig nur im sichtbaren Teil auf und ein, das noch eingerollte Papier liegt als Zylinder um den Stab und wird dünner | Momozì 2, Dezember 2026 | TypeScript, CSS (clip-path) |
| [weiches-aufklappen](weiches-aufklappen/) | Ein aufklappbarer Abschnitt gleitet ohne Überschwingen auf, der Inhalt blendet Zeile für Zeile ein wie in Apples Menüs; zu blendet alles zügig aus | Momozì 2, Dezember 2026 | TypeScript, Web Animations, CSS-Masken |
| [zeichen-morph](zeichen-morph/) | Ein geschriebenes chinesisches Zeichen verformt sich Strich für Strich in die Druckschrift des Geräts: Striche verschieben sich, werden dicker oder dünner und nehmen Ecken und Serifen an, ohne Überblenden; für jedes Zeichen zur Laufzeit gerechnet | Momozì 2, Dezember 2026 | TypeScript, Web Worker, WebGL (Abstandsfelder), Svelte 5 |

## Neue Animation ablegen

1. Einen Ordner mit einem sprechenden Namen anlegen.
2. Die reine Rechnung (ohne DOM und Framework) von der Darstellung trennen, damit sie sich übertragen und testen lässt.
3. In die README des Ordners schreiben: was man sieht, wie es funktioniert, die abgestimmten Werte, Verworfenes mit Grund, Stolperfallen, Hinweise zum Übertragen.
4. Kurze Filme (Handy und Tablet) in `filme/` legen.
5. Eine Zeile in der Tabelle oben ergänzen.
