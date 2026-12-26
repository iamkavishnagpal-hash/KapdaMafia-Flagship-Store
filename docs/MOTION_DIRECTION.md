# Entrance motion direction

| Stage | Layer and behaviour | Timing |
| --- | --- | --- |
| Arrival | Owner-supplied shutter photo in a fixed surround. Skip intro is available immediately. | Start when the image loads |
| Opening | The shutter aperture lifts while the photographed surround stays fixed. | 1,050 ms, cubic-bezier(.65,0,.18,1) |
| Doors | Two translucent door layers slide outward over the foyer artwork. | 650 ms after the shutter clears |
| Foyer | Two accessible store links appear over the conceptual showroom artwork. Keyboard focus moves to the first link. | About 1,700 ms after opening starts |
| Entry | Navigate directly to the selected store and save the preference locally. | Immediate |

The shutter is `public/media/flagship-shutter.jpg`. The foyer artwork in
`public/media/flagship-foyer.webp` is conceptual decorative imagery and does not
represent verified physical store photography.

Skip intro opens the foyer immediately. Reduced motion and data-saving
preferences use the static foyer. A failed shutter image or an image still
unavailable after 800 ms also opens the foyer. Direct shopping routes,
external referrals and query-string arrivals bypass the automatic entrance.
The gateway can be reopened from store navigation. No audio plays.

Run `node scripts/qa-flagship-gateway.cjs` against a local development server
using `KM_PREVIEW_URL` to verify store selection, preference persistence,
reduced motion and shutter failure at the supported test widths.
