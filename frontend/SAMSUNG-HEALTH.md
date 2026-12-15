# Samsung Health direkt lesen

Der Mealtracker übernimmt Schritte und Aktivitätskalorien genau so, wie Samsung Health sie unter
„Tägliche Aktivität“ zeigt. Er liest sie mit dem **Samsung Health Data SDK** direkt aus Samsung Health
(`android/app/src/main/java/io/github/marcelpark/mealtracker/SamsungHealthPlugin.kt`,
`src/samsungHealth.js`).

Gelesen werden: Schritte, Aktivitätskalorien (Workouts, auch manuell gebuchte, und Alltagsbewegung
von Handy und Uhr, von Samsung ohne Überschneidungen zusammengezählt), Gesamtkalorien bis jetzt,
aktive Zeit und Strecke.

Health Connect nutzt der Mealtracker nicht: Samsung Health schreibt seine Aktivitätskalorien dort
nur für Workouts hinein, die Alltagsbewegung fehlt.

## Einmalig einrichten

### 1. SDK herunterladen

1. https://developer.samsung.com/health/data/overview.html → Abschnitt „SDK download“ →
   **Samsung Health Data SDK v1.1.0** herunterladen (Samsung-Konto nötig, Lizenz bestätigen).
2. Aus dem ZIP die Datei `samsung-health-data-api-<version>.aar` nach
   `frontend/android/app/libs/` kopieren.

Das SDK braucht Android 10 oder neuer, deshalb ist `minSdkVersion` in
`android/variables.gradle` auf 29 gesetzt.

Die `.aar` ist absichtlich nicht im Git (`*.aar` steht in `android/.gitignore`): Samsungs Lizenz
erlaubt keine Weitergabe. Ohne sie lässt sich die Android-App nicht bauen.

### 2. Developer Mode in Samsung Health einschalten

Solange der Mealtracker keine registrierte Partner-App bei Samsung ist, liest das SDK nur im
Developer Mode:

1. Samsung Health → ⋮ → Einstellungen → **Über Samsung Health**.
2. Schnell mindestens zehnmal auf die Versionsnummer tippen.
3. **Developer mode (Samsung Health Data SDK)** öffnen, Hinweis bestätigen.
4. **Developer Mode for Data Read** einschalten.

Für Schreiben bräuchte man einen Zugangscode von Samsung; der Mealtracker liest nur.

### 3. App bauen

```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug    # oder: npx cap run android
```

### 4. In der App verbinden

Profil → **Samsung Health** → „Verbinden“ → in Samsung Health den Zugriff auf Schritte und
Aktivitätsübersicht erlauben.

Steht im Profil „Samsung Health nicht bereit“, nennt der Text den Grund. „2003: could not get
policy“ heißt: „Developer Mode for Data Read“ ist aus (Schritt 2). Danach Samsung Health einmal
beenden (Einstellungen → Apps → Samsung Health → Stopp erzwingen) und den Mealtracker neu öffnen.

Zum Vergleich mit Samsung Health zeigt die Admin-Ansicht „Daten aus Samsung Health anzeigen“ im
Profil die gelesenen Werte eines Tages; „Text kopieren“ kopiert sie.
