# Galerie-Editor

Ein kleines Programm zum Bearbeiten der Galerie auf der Webseite. Damit lassen
sich Bilder hinzufügen, ändern und löschen — ganz ohne die
Datei `public/paintings.json` von Hand zu bearbeiten.

Der Editor ist vollständig von der Webseite getrennt: er liegt komplett in
diesem Ordner (`cms/`) und wird nicht mit veröffentlicht.

## Starten

Am einfachsten: im Hauptordner des Projekts die Datei
**„Galerie bearbeiten"** doppelt anklicken.

Es geht ein schwarzes Fenster auf, in dem die Galerie startet. Beim ersten
Mal dauert das ein paar Minuten, weil die Vorschaubilder erzeugt werden —
danach geht es schnell. Sobald alles bereit ist, öffnen sich die Webseite und
der Editor von selbst im Browser.

Das schwarze Fenster bitte offen lassen, solange gearbeitet wird. Zum Beenden
einfach schließen.

Fehlt auf dem Rechner noch Node.js, sagt das Fenster Bescheid und nennt die
Adresse zum Herunterladen.

Wer lieber ein Terminal benutzt: im Hauptordner ein Terminal öffnen und
eingeben:

```
npm run edit
```

Damit starten zwei Dinge gleichzeitig:

| Was            | Adresse                 |
| -------------- | ----------------------- |
| Die Webseite   | http://localhost:5173   |
| Der Editor     | http://localhost:5174   |

Am besten beide Adressen nebeneinander im Browser öffnen. Jede Änderung im
Editor erscheint nach wenigen Sekunden automatisch auf der Webseite — so lässt
sich alles in Ruhe ansehen, bevor es hochgeladen wird.

Zum Beenden im Terminal `Strg + C` drücken.

Wenn nur der Editor gebraucht wird (ohne Vorschau): `npm run cms`

## Bearbeiten

Für jedes Bild gibt es ein eigenes Feld mit:

- **Bild** — Auswahlliste aller Bilder aus dem Ordner `public/images`.
  Es lässt sich nur ein Bild auswählen, das wirklich vorhanden ist.
  Ganz oben stehen unter „Neu" die Bilder, die in keinem
  anderen Eintrag vorkommen. Darunter stehen die übrigen — auswählen lassen
  sie sich trotzdem.
- **Titel**, **Jahr**
- **Technik** — nur das kurze Stichwort, z. B. `Acryl`, `Gouache` oder `Öl`.
  Danach können Besucher die Galerie sortieren, deshalb bitte immer gleich
  schreiben.
- **Technik und Malgrund** — der Text, der beim Bild steht, z. B.
  „Acryl auf Leinwand".
- **Verkäuflich?** — „Verkäuflich" oder „Unverkäuflich". Steht in der Galerie
  und in der Detailansicht beim Bild. Solange nichts festgelegt ist, zeigt die
  Webseite dazu nichts an.
- **Hinzugefügt am** — wird bei neuen Bildern von selbst auf heute gesetzt.
  Das Datum bestimmt die Reihenfolge: die neuesten Bilder stehen oben.
- **Maße** — Breite und Höhe einzeln eintragen, das `×` und das `cm` kommen
  von selbst dazu.
- **Notiz** — der längere Text, der in der Detailansicht erscheint.
  Kann leer bleiben.
- **Nicht in der Galerie zeigen** — das Bild erscheint nicht in der Galerie,
  lässt sich aber an anderer Stelle der Webseite anklicken (z. B. das Foto
  bei „Über mich"). Der Eintrag wird im Editor gestrichelt dargestellt.

Rechts neben jedem Bild:

- **✕** entfernt den Eintrag aus der Galerie. Die Bilddatei selbst bleibt
  erhalten.

Ganz oben gibt es **„+ Neues Bild hinzufügen"**.

Alles wird automatisch gespeichert, ein paar Sekunden nach der letzten
Eingabe. Oben links steht, ob alles gespeichert ist.

## Ein neues Bild aufnehmen

1. Die Bilddatei (`.jpg`, `.png` oder `.webp`) in den Ordner `public/images`
   kopieren.
2. Im Editor auf **„+ Neues Bild hinzufügen"** klicken.
3. In der Auswahlliste **Bild** die neue Datei auswählen. Sie taucht dort von
   selbst auf, spätestens nach ein paar Sekunden — der Editor muss nicht neu
   gestartet werden.
4. Titel, Jahr, Technik und Maße eintragen und festlegen, ob das Bild
   verkäuflich ist.

## Fehlende Bilder

Wenn zu einem Eintrag die Bilddatei fehlt — zum Beispiel weil sie umbenannt
oder gelöscht wurde —, wird dieser Eintrag rot umrandet und zeigt eine
Meldung an. Oben im Kopfbereich erscheint zusätzlich eine Warnung, und die
Schaltfläche **„Speichern und Hochladen"** lässt sich so lange nicht anklicken,
bis für jeden Eintrag ein gültiges Bild ausgewählt ist.

## Änderungen herunterladen

Wenn jemand anderes etwas an der Galerie geändert hat, holt die Schaltfläche
**„Änderungen Herunterladen"** oben im Kopfbereich den neuesten Stand.

Das geht nur, solange hier alles hochgeladen ist. Gibt es noch eigene, nicht
hochgeladene Änderungen, erscheint ein Hinweis — dann zuerst
**„Speichern und Hochladen"** anklicken und es danach noch einmal versuchen.
Ein neu hineinkopiertes Foto, das noch in keinem Eintrag steht, stört dabei
nicht.

## Hochladen

Wenn alles passt: oben rechts auf **„Speichern und Hochladen"** klicken.
Dabei passiert der Reihe nach:

1. Die Vorschaubilder für neue Fotos werden erzeugt.
2. Die Änderungen werden gesammelt und gespeichert.
3. Alles wird zum Server hochgeladen.

Danach dauert es noch ein bis zwei Minuten, bis die Änderungen auf der echten
Webseite zu sehen sind.

Wenn dabei etwas schiefgeht, erscheint eine Meldung mit der Ursache. Unter
„Technische Einzelheiten" stehen die genauen Ausgaben — die sind hilfreich,
wenn Olli sich das ansehen soll.

## Für Entwickler

- Kein einziges npm-Paket: nur Node-Bordmittel (`http`, `fs`, `child_process`).
  Deshalb hat `cms/package.json` bewusst keine `dependencies` — der Editor darf
  niemals in den Build der Webseite geraten.
- Der Server lauscht ausschließlich auf `127.0.0.1`, weil er `git` und `npm`
  im umgebenden Repository ausführt. Nicht über `--host` freigeben.
- `public/paintings.json` wird atomar geschrieben (temporäre Datei plus
  `rename`), damit der Datei-Watcher von Vite nie eine halb geschriebene Datei
  sieht. Das automatische Neuladen der Webseite steckt bereits in
  `vite.config.js` und wurde nicht angefasst.
- Beim Schreiben werden die Felder in fester Reihenfolge abgelegt
  (siehe `WORK_KEYS` in `server.js`), leere optionale Felder entfallen.
- „Änderungen Herunterladen" macht `git pull --ff-only` und weigert sich,
  solange es Änderungen an `public/paintings.json` oder `public/images` gibt,
  die noch nicht committet sind. Automatisches Zusammenführen wäre die einzige
  Stelle, an der dieses Werkzeug Arbeit vernichten könnte.
- Nichts wird über `npm run …` gestartet: npm ist auf Windows ein `.cmd`,
  und `spawn` weigert sich, so etwas ohne Shell zu starten (`EINVAL`).
  Deshalb rufen `start.js` und der Publish-Schritt `node` direkt auf.
- „Galerie bearbeiten.cmd" ist nur ein Wrapper um `cms/start-gallery.ps1` —
  Windows öffnet eine doppelt angeklickte `.ps1` im Editor, statt sie
  auszuführen. Das `.ps1` ist UTF-8 **mit** BOM, sonst liest Windows
  PowerShell 5.1 die Umlaute als ANSI.
- Der Launcher wartet auf die Ports, statt eine Wartezeit zu raten. Dabei
  muss pro Adressfamilie ein eigener Socket her: vite lauscht nur auf `::1`,
  der Editor nur auf `127.0.0.1`.
- Anderer Port: `CMS_PORT=5180 npm run cms`
