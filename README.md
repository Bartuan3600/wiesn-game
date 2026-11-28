# Auf der Wiesn

Begehbare Theresienwiese 2026 im Browser: Third-Person, warme Abendsonne, Minikarte und Lageplan. Kein Build-Schritt, nur statische Dateien und Three.js als ES-Modul.

## Starten

```bash
python3 -m http.server 8731
```

Dann [http://127.0.0.1:8731](http://127.0.0.1:8731) öffnen. Alternativ `npx serve -l 8731`.

`file://` funktioniert nicht, weil die Module per HTTP geladen werden.

## Steuerung

- **WASD** oder Pfeiltasten: gehen, relativ zur Kamera
- **Umschalt**: rennen
- **Maus ziehen** (oder rechter Stick): Kamera um die Figur
- **Mausrad**: Abstand
- **E**: am Hackerzelt hinein, drinnen wieder hinaus. Andere Zelte zeigen nur den Hinweis.
- **M**: Lageplan
- **Q**: Bildqualität (Lichter und Kränze)
- **B**: leichte Bewegungsunschärfe an und aus
- Am Handy: der Stick erscheint unter dem linken Daumen (kurz = gehen, ganz durchgedrückt = rennen). Unten rechts: Sprung, Sprint, und E nur an einem Eingang. Die rechte Hälfte schwenkt, zwei Finger zoomen. Die runde Karte sitzt oben links, Pause oben rechts. Tastatur und Maus blenden die Touch-Fläche aus. PC: WASD, Umschalt, Leertaste, E, M, Esc.

Die Figur startet am Haupteingang im Norden und blickt die Wirtsbudenstraße nach Süden hinunter.

## Was drin ist

Maßstab in Metern. Wiese nach dem OpenStreetMap-Umriss, Zeltreihen nach dem Geländeplan 2026 (Kompass auf dem Plan: Norden zeigt nach rechts). 14 große Zelte mit eigenen Grundrissen und Dachfarben, Oide Wiesn, Bavaria und Ruhmeshalle auf dem Westhang, U-Bahn-Zugänge, Fahrgeschäfte entlang der Schaustellerstraße, Buden, Bäume, ein paar Laufende. Kollision mit Zelten, Fahrgeschäften und dem Wiesenrand.

Dachfarben sind nur zur Orientierung. Keine Brauereilogos, der offizielle Plan ist nicht eingebaut.

## Wie genau die Karte ist

- Straßenachsen und Reihenfolge der großen Zelte folgen dem Plan 2026: westliche Reihe von Süd nach Nord Paulaner, Schottenhamel, Hacker, Hofbräu, Armbrustschützenzelt, Marstall; östliche Reihe Löwenbräu, Bräurosl, Augustiner, Ochsenbraterei, Fischer-Vroni. Schützen-Festzelt steht zurückversetzt, Käfer und Weinzelt liegen südlich an der Matthias-Pschorr-Straße, die Oide Wiesn im Südwesten.
- Grundflächen sind an veröffentlichte Maße angelehnt (Hofbräu 85×62 m, Hacker tiefer als breit, Schottenhamel aus der bekannten Hallenfläche) und so gerückt, dass die Wirtsbudenstraße eine gerade Schneise bleibt. Marstall und Armbrust sitzen etwas weiter südlich als auf dem Plan, weil der Nordzipfel der Wiese schmaler ist als die gezeichneten Kästen.
- Die 21 kleinen Zelte stehen als Reihe an Schaustellerstraße und Querstraßen, nicht jeder Stand auf dem exakten Planpunkt.
- Fahrgeschäfte sind einfache Modelle an den beschrifteten Stellen (Riesenrad, Olympia Looping, Teufelsrad, Alpinabahn, Türme, Wildwasserbahn, Wilde Maus). Das Chaos-Pendel steht für ein unbenanntes Pendel in diesem Band.
- Der Westhang zur Bavaria ist ein weiches Profil, kein vermessenes Gelände. U-Bahn-Eingänge liegen am Wiesenrand in Richtung der echten Stationen, nicht im Schacht.

## Hinweis für Aufnahmen

`?autostart=1&shot=overview` (Draufsicht), `shot=third` (Wirtsbudenstraße), `shot=interior` (Hackerzelt), `shot=entrance` (Eingang mit Hinweis), `shot=map` (Lageplan). `?test=1` prüft Kollision und die 14 großen Zelte.

Texturen sind zur Laufzeit auf Canvas gezeichnet (niedrige Auflösung, kachelbar). Die Schrift für Uhr und Geld ist [Bangers](https://fonts.google.com/specimen/Bangers) von Google Fonts, sonst Impact. Kein Brauereilogo.

## Spielfigur austauschen

Standard ist `models/player.glb` (Meshy, Mixamo-Skelett, Clips Running, Walking, Idle). Eine andere Datei geht mit `?player=models/andere.glb`.

Die Menge läuft aus `models/npc/`. Neue Dateien in `models/npc/manifest.json` eintragen (`gender`: `m` oder `f`), mehr ist nicht nötig. `?npcs=40` begrenzt die Anzahl. Frauen werden etwas kleiner gespawnt. Ab etwa 60 m werden die Figuren ausgeblendet und ihre Animation gestoppt.

Der Lader sucht Animationen am Namen, Großschreibung egal: etwas mit „idle“ oder „stand“, „walk“, „run“ oder „sprint“. Die Figur wird auf etwa 1,80 m skaliert, die Füße auf den Boden gesetzt, und dreht sich in Laufrichtung. Idle, Walk und Run überblenden mit der Geschwindigkeit. Fehlt eine Datei oder eine Clip, bleibt die einfache Blockfigur.

Die Meshy-Datei schaut in +Z, das ist vorne. Läuft eine andere Figur rückwärts, `?facing=3.1416` anhängen. Der alte Test-Soldat (`models/Soldier.glb`) braucht diese Drehung.

## GitHub Pages

Die Seite ist vorbereitet: `index.html` im Wurzelverzeichnis, relative Pfade, `.nojekyll`, Workflow `.github/workflows/pages.yml`.

Hier liegt kein Schreibzugriff auf GitHub (`gh` ist nicht angemeldet). Was noch von Hand fehlt:

1. Öffentliches Repo `wiesn-game` anlegen. Das mit Cursor verbundene Konto ist `Bartuan3600`.
2. Diesen `main`-Stand dorthin pushen: `git remote add github git@github.com:Bartuan3600/wiesn-game.git` und `git push github main`.
3. Unter Settings, Pages die Quelle **GitHub Actions** wählen. Jeder Push auf `main` startet den Workflow.
4. Die Adresse ist dann `https://bartuan3600.github.io/wiesn-game/`.

Ohne Actions geht auch Pages mit „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.

Lokal weiter mit `python3 -m http.server 8731`. `file://` lädt die Module nicht. Ohne Netz fehlt nur die Google-Schrift fürs HUD.
