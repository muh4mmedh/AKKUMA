# Colombo Freight, redesign

A static site: open `index.html` through any web server. There is no build step.

- `js/world.js` the port in the shape of the wordmark, and the camera flight. One number, `u`, says where the camera is (0 from above, 1 sea, 2 air, 3 road, 4 to 7 the port).
- `js/planner.js`, `js/pack.js` the load planner. `js/pack.test.js` checks the packing: run `node --test` in `js/`.
- `js/globe.js`, `js/lanes.js` the globe, with the usual sea lanes. Distances are worked out from the lane points.
- `js/app.js` ties the page together and writes the WhatsApp or email message.
- `models/fleet.glb` all 3D models, made for this site. Without WebGL the page shows the pictures in `img/still-*.webp`.

Before going live on the real domain, remove `<meta name="robots" content="noindex">` from `index.html`.

Fonts: Archivo (SIL Open Font License). 3D library: three.js (MIT). Coastlines: Natural Earth (public domain).

## Textures and X-ray

Photos in `img/tex/` are from [Poly Haven](https://polyhaven.com/textures) (CC0): Rusty Metal 02, Blue Metal Plate, Asphalt 02, Concrete Floor Worn 001 and Plywood. The `-nr` files hold relief in red and green and roughness in blue. `scanner()` in `js/look.js` holds the slice that is cut away for the X-ray; `sweep()` in `js/world.js` moves it with the scroll. Cargo is orange for goods and blue for metal, as on a customs scanner.

## How the picture is made

| Effect | Where |
| --- | --- |
| Procedural noise | `noise()`, `vn`, `fbm` in `js/look.js`; used for rust, puddles, foam, fog and clouds |
| Normal and roughness maps | `weather()` for metal, `paved()` for tar and concrete |
| Soft directional shadows | `softShadows()`: sharp at the contact, wider with distance |
| Fresnel rim light, caustics on hulls | `weather()`; colour per chapter in `frame()` |
| Light through leaves, waves and clouds | `leafy()`, `water()`, `cloud()` |
| Planar reflection | `mirror()` in `js/air.js`, read by `water()`, `gloss()` and `paved()` |
| Ambient occlusion, volumetric fog and clouds | `atmosphere()` in `js/air.js` |

## After a change

Run `node js/stamp.mjs`. GitHub Pages lets browsers keep files for ten minutes; the stamp gives changed files a new address, so visitors get them at once and never a mix of old and new.

## Speed

Each model is one mesh, so a frame needs about 30 to 130 draw calls. Before the 3D shows, the page prepares its shaders, times two heavy scenes on the visitor's device and picks the best of eight quality steps it can hold; it steps down again if frames slip (`steps` in `js/app.js`). Add `?fx=3` to lock the best look, `?fx=0` the lightest, `?flat` for the still pictures.
