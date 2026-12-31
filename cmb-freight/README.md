# Colombo Freight, redesign

A static site: open `index.html` through any web server. There is no build step.

- `js/world.js` the five places (the logo as a port, sea, air, road, the yard) and the camera. One number, `u`, says how far the visitor has scrolled: 0 the logo from above, 1 at sea, 2 in the air, 3 on the road, 4 and 5 the yard, 6 two ships, 7 the customs scanner. Between the first scenes the camera goes through the logo: into the first O, back up over the whole name, into the second, back, into the third (`TRIPS` says when, `LINK` how each scene lies inside the logo, `through()` draws it).
- `js/logo.js` the outlines of the logo, which `sign()` in `js/world.js` fills with container stacks, a harbour, an apron and a loading bay.
- `js/kit.js` what the places are built from: daylight, sky, sea, ground, containers and the X-ray.
- `js/planner.js`, `js/pack.js` the load planner. `js/pack.test.js` checks the packing: run `node --test` in `js/`.
- `js/globe.js`, `js/lanes.js` the globe, with the usual sea lanes. Distances are worked out from the lane points.
- `js/app.js` ties the page together and writes the WhatsApp or email message.
- `models/` the 3D models, in metres. `img/real/` skies, ground, sea and paint.
- Without WebGL the page shows `img/still-*.webp`, or `img/tall-*.webp` on upright screens.
- The first scroll has to be as smooth as the second. Pictures are unpacked beside the page, and everything a scene needs goes to the graphics chip in small pieces before the scene is shown (`prepare` in `js/world.js`). A scene that is not ready yet is stood in for by its photograph. The opening picture has three shapes (`tall-hero`, `mid-hero`, `still-hero`) so that it matches the 3D logo at every window size.

Before going live on the real domain, remove `<meta name="robots" content="noindex">` from `index.html`.

## How the picture is made

| What you see | Where |
| --- | --- |
| Real daylight on everything, from photographed skies | `daylight()` and `dome()` in `js/kit.js` |
| Sun shadows, drawn again only when something in them moves | `light()` in `js/world.js` |
| Shade in corners | baked into the models |
| Ribs, rust and dirt on the container stacks | `boxes()` and `open()`: relief and wear from pictures, a colour per box |
| Waves, foam, wake, the sky and the ship mirrored in the water | `sea()` and `mirror()` |
| X-ray | `scanner()` holds the slice that is cut away, `film()` draws the glassy shell, `move()` of each place ties it to the scroll |
| The bright line between two places | `frame()` in `js/world.js` |
| The round opening in the O's | `through()` in `js/world.js` |

## Sharpness and speed

The scenes are drawn straight to the screen, at the full sharpness of the display up to twice normal, and never below one and a half times on a fine display. When a device cannot keep up, the mirror in the sea and the detail of the shadows give way first (`steps` in `js/app.js`). The port loads first and the other places follow while the visitor reads. Add `?fx=3` to lock the best look, `?fx=1` the lightest, `?flat` for the still pictures.

## After a change

Run `node js/stamp.mjs`. GitHub Pages lets browsers keep files for ten minutes; the stamp gives changed files a new address, so visitors get them at once and never a mix of old and new.

## Credits

The models below are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were simplified, repainted and lit again. The licence asks for the credit to stay visible, so keep the list in the footer of the page.

| Used for | Model | By |
| --- | --- | --- |
| Truck | [Caminhão Volvo FH 750](https://sketchfab.com/3d-models/314f957331344efcb574b35da7bba99f) | Matheus.Molina |
| Trailer | [Semi Trailer](https://sketchfab.com/3d-models/f507a422e9344e76934c5fbf06eb81d7) | NoblecatSoft |
| Container | [Cargo Container Long](https://sketchfab.com/3d-models/e17bf317c0a449af9f0dbdb803e07488) | sc8di |
| Forklift | [forklift](https://sketchfab.com/3d-models/73d21c990e634589b0c130777751be28) | mohammad6511 |
| Car | [Chevrolet Suburban 2015-Unmarked](https://sketchfab.com/3d-models/b01950cf99aa48c1ba2ebd0addc8a9d4) | David_Holiday |
| Plane | [Boeing 787-9 Singapore Airlines](https://sketchfab.com/3d-models/d383b7e3b858407e8cff7365820cc4dd) | mudkipz321 |
| Loaded pallet | [Pallet+Boxes+Forklift RAWscan](https://sketchfab.com/3d-models/c2cf485ab7ca42c78807e72d8952cc5a) | Andrea Spognetta (Spogna) |
| Tank container | [TANK CONTAINER](https://sketchfab.com/3d-models/eec45ad2a0f04dce907149a9a22c9800) | liebherr996litronic |
| Ship | [Bulk Carrier](https://sketchfab.com/3d-models/93c076900f004102b78dfac989efae1d) | medialog |
| Yard crane | [Gantry Crane](https://sketchfab.com/3d-models/76119b46c26f436ba78f4b53c98fc935) | alanUscanga |
| Coconut palm | [Coconut Tree](https://sketchfab.com/3d-models/2b959f888db340259e0679839cd224e1) | gelmi.com.br |
| Palm | [Realistic Palm Tree Model vol.1](https://sketchfab.com/3d-models/24bc514ac5e04e56a97fcb9b555aa67d) | aliyeredon |

Clouds from above: [photo by Pero Kalimero on Unsplash](https://unsplash.com/photos/nimbus-clouds-and-blue-calm-sky-9BJRGlqoIUk). From [Poly Haven](https://polyhaven.com) (CC0): Kloofendal 48d Partly Cloudy, Rural Asphalt Road, Clean Asphalt, Forest Ground 01, Barrel 01, Wooden Crate 01, Cardboard Box 01, Sofa 02, Painted Wooden Cabinet, Vintage Suitcase. The pictures in `img/kind-*.webp` are rendered from the same models.

Fonts: Archivo (SIL Open Font License). 3D library: three.js (MIT). Coastlines: Natural Earth (public domain).
