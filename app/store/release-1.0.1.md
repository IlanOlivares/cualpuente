# Texts for version 1.0.1

The name, description, keywords and pictures stay as they are.

### What's New, Spanish (Mexico)
```text
• Corregimos un error que podía recomendar Stanton en el carril general o en Ready Lane. Hacia El Paso, Stanton es solo SENTRI.
• Elige tu puente y ábrelo siempre primero. Te decimos si otro te ahorra 30 minutos o más.
• Si CBP deja un puente sin datos, ves su última lectura con su hora, hasta por 90 minutos.
• "Ver la fila en vivo" abre directo el video de cada puente.
```

### What's New, English (U.S.)
```text
• Fixed an error that could recommend Stanton for general lanes or the Ready Lane. Going into El Paso, Stanton is SENTRI only.
• Keep one bridge as yours and it always opens first. We tell you when another saves 30 minutes or more.
• When CBP leaves a bridge without data, you see its last reading with its time, for up to 90 minutes.
• "See the line live" opens each bridge's own video.
```

### Add at the top of the review notes
Then paste the rest from [review-notes.md](review-notes.md).
```text
VERSION 1.0.1 FIXES A CRITICAL BUG. Stanton Street bridge accepts only SENTRI members' cars going into the United States. On December 29, 2026, CBP's public feed listed Stanton's wait under the general lane by mistake, and version 1.0 recommended that bridge to drivers who cannot use it. Version 1.0.1 never shows Stanton as open for any lane except SENTRI, whatever the feed says.
```

### Request for an expedited review
Only after submitting, with Apple's form for it.
```text
Reason: critical bug fix.

cuálpuente tells people driving from Ciudad Juárez, Mexico into El Paso, Texas which border bridge to take. Version 1.0 can send drivers to a bridge they are not allowed to use.

The Stanton Street bridge accepts only SENTRI (trusted traveler) cars northbound. On December 29, 2026, the public feed from U.S. Customs and Border Protection listed Stanton's 3-minute wait under the general lane. Version 1.0 reads that feed directly, so it recommended Stanton to general-lane drivers, who cannot cross there and would have to turn around and join another line. We cannot correct this from our server.

Steps to reproduce on version 1.0, while the feed has the error:
1. Open the app and choose "Carril general" (general lanes), then "Centro".
2. The app names Stanton, with a 3-minute wait. The correct answer was Paso del Norte.
The error in the feed comes and goes, so the app may look correct when you test it.

Version 1.0.1 never offers Stanton for any lane except SENTRI. We tested it against the feed while it had the error.
```
