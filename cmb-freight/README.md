# Colombo Freight, redesign

A static site: open `index.html` through any web server. There is no build step.

- `js/world.js` the port in the shape of the wordmark, and the camera flight. One number, `u`, says where the camera is (0 from above, 1 sea, 2 air, 3 road, 4 to 7 the port).
- `js/planner.js`, `js/pack.js` the load planner. `js/pack.test.js` checks the packing: run `node --test` in `js/`.
- `js/globe.js`, `js/lanes.js` the globe, with the usual sea lanes. Distances are worked out from the lane points.
- `js/app.js` ties the page together and writes the WhatsApp or email message.
- `models/fleet.glb` all 3D models, made for this site. Without WebGL the page shows the pictures in `img/still-*.webp`.

Before going live on the real domain, remove `<meta name="robots" content="noindex">` from `index.html`.

Fonts: Archivo (SIL Open Font License). 3D library: three.js (MIT). Coastlines: Natural Earth (public domain).
