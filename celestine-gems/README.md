# CelestineGems — landing page

Landing page for **CelestineGems** (Ceylon · Quality · Trust), a wholesaler of heated & unheated Sri Lankan blue sapphires.

- **Three.js**: a procedurally cut, refractive sapphire (IOR 1.77) with twinkling sparkles, light blades and bloom. It follows you down the page and changes colour from "unheated" to "heated" as you scroll through that section.
- **GSAP + ScrollTrigger**: pinned "Heated vs Unheated" section, a horizontal "Mine to market" journey, word-by-word text reveals, a scroll-reactive marquee, 3D tilt cards and magnetic buttons.
- **Lenis**: smooth scrolling.
- Handles reduced motion, gives low-power phones a lighter scene (no bloom, fewer particles), and falls back to a static background if WebGL isn't available.

## Run it

```bash
npm install
npm run dev       # local dev server
npm run build     # production build → dist/
npm run preview   # serve the build
```

`dist/` is a static site, so you can upload it anywhere (Netlify, Vercel, GitHub Pages, cPanel hosting…).

## Fill in your details: `src/config.js`

| Setting | What to put |
| --- | --- |
| `whatsappNumber` | Digits only with country code, e.g. `94771234567`. Until set, WhatsApp buttons open an Instagram DM. |
| `email` | Business email. The email link stays hidden until this is set. |
| `formEndpoint` | Form endpoint, e.g. a free [Formspree](https://formspree.io) form URL. Without it, the form opens the visitor's email app (or WhatsApp/Instagram). |
| `facebookUrl` | Check that this is your Facebook page URL. |
| `stones` | Your featured stones. Put photos in `public/stones/`, add `image: './stones/file.jpg'`, and set `sample: false` once the details are real. |

The copy in `index.html` (story steps, trust points, lab names) is a starting draft. Please check it matches how you actually work, especially which labs you certify with.
