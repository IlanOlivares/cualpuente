# Screenshots

Six pictures, each in Spanish and in English, in this order. The first two do
most of the work: they show before anyone scrolls.

| # | Screen | Set it up | Caption ES | Caption EN | Alt text ES | Alt text EN |
|---|---|---|---|---|---|---|
| 1 | Main screen | Ready Lane, from Oriente | El mejor puente, ahorita | The best bridge, right now | La app recomienda un puente, con su fila, el camino y la hora de la lectura | The app names one bridge, with its line, the drive and the time of the reading |
| 2 | Home Screen with the medium and small widgets | Nothing personal on the Home Screen | Sin abrir nada | Without opening anything | Dos widgets en la pantalla de inicio con el mejor puente y su fila | Two Home Screen widgets showing the best bridge and its line |
| 3 | Set an alert | Zaragoza, Ready Lane, while its line is long | Te avisamos cuando baje | We'll tell you when it drops | Opciones para recibir un aviso cuando la fila baje de 15, 30, 45 minutos o 1 hora | Choices for an alert when the line drops below 15, 30 or 45 minutes, or 1 hour |
| 4 | The other bridges | Main screen, scrolled down | Los cinco puentes, comparados | All five bridges, compared | Lista de los otros puentes con su tiempo total y su peaje | List of the other bridges with their total time and toll |
| 5 | A bridge's page | A bridge whose line moved during the day | Cómo va la fila hoy | How the line is moving today | Gráfica de la fila de hoy en un puente, con carriles abiertos, peaje y horario | Chart of today's line at one bridge, with lanes open, toll and hours |
| 6 | iPhone: Lock Screen with both widgets. Android: first question, "¿Cómo cruzas?" | | iPhone: También en la pantalla de bloqueo. Android: Para tu carril | iPhone: On the Lock Screen too. Android: For your lane | iPhone: Pantalla de bloqueo con el mejor puente. Android: Cuatro carriles para elegir | iPhone: Lock Screen showing the best bridge. Android: Four lanes to choose from |

## Rules

- Real screens with real readings under 90 minutes old. No invented times.
- Captions in Inter Tight 600, white on Night `#0c1233`, above the screen, in the
  top fifth at most. No prices, no "#1", no CBP or government seals.
- Apple's set shows iPhones only; Google's shows Android only.
- PNG without transparency, or JPEG.

## Sizes

| Store | Needs |
|---|---|
| App Store | 1320 × 2868 (iPhone 18 Pro Max, the simulator's own size). Apple scales it down. Its page also names the 6.3-inch size as required, so if App Store Connect asks, repeat on an iPhone 18 Pro: 1206 × 2622 |
| Google Play, phone | 2 to 8. Make at least 4, 1080 × 1920 or larger, at 9:16, so Google can feature the app |
| Google Play, icon | 512 × 512. `pictures/google/icon.png` |
| Google Play, feature graphic | 1024 × 500, required. `pictures/google/banner.png` |

Apple will ask for iPhone Duo pictures from April 2027.

## The iPhone set

Ready in `pictures/ios/`, taken on 27 December 2026 with that afternoon's
readings. To make them again, save full-size captures as `1-es.png` to `6-en.png`
in one folder and run:

```bash
swift app/store/pictures/make.swift FOLDER
```

Let the simulator keep its own clock: setting the time by hand changes the date
on the Lock Screen. Do not use a cloned simulator for a second language; it
shares the first one's app data.

Android pictures need an Android phone or emulator, which this Mac does not have yet.
