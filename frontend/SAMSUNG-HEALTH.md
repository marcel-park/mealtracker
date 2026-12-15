# Samsung Health direkt lesen

Samsung Health schreibt seine Aktivitätskalorien nicht nach Health Connect (nur die Kalorien von
Workouts). Damit der Mealtracker genau die Zahl aus Samsung Health → „Tägliche Aktivität“ bekommt,
liest er sie mit dem **Samsung Health Data SDK** direkt aus Samsung Health
(`android/app/src/main/java/io/github/marcelpark/mealtracker/SamsungHealthPlugin.kt`,
`src/samsungHealth.js`).

Gelesen werden: Schritte, Aktivitätskalorien (Workouts, auch manuell gebuchte, und Alltagsbewegung
von Handy und Uhr), Gesamtkalorien bis jetzt, aktive Zeit und Strecke.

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

Solange Samsung Health verbunden ist, nimmt die Hauptansicht Schritte und Aktivitätskalorien von
dort. Health Connect wird dann nicht mehr gelesen (bleibt aber verbunden, bis es entfernt wird).
Steht im Profil „Samsung Health nicht bereit“, nennt der Text den Grund (z. B. Developer Mode aus
oder Samsung Health veraltet).

Zum Vergleich zeigt die Admin-Ansicht „Health-Connect-Daten“ ganz oben „Samsung Health direkt“.
