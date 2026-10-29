# CelestineGems — website

Multi-page site for **CelestineGems** (Ceylon · Quality · Trust), a wholesaler of heated & unheated Sri Lankan sapphires.
Live at https://celestine-gems.netlify.app

| Page | File | What it does |
| --- | --- | --- |
| Home | `index.html` · `src/pages/home.js` | 3D sapphire hero (Three.js), scroll choreography (GSAP + Lenis), heated vs unheated, mine-to-market, featured stones, FAQ, inquiry form |
| Collection | `collection.html` · `src/pages/collection.js` | Filter by colour / treatment / cut / availability, sort, animated re-layout (GSAP Flip), filters kept in the URL |
| Stone | `stone.html` · `src/pages/stone.js` | `/stones/<slug>`: gallery, specs, WhatsApp + prefilled inquiry, share, similar stones |
| Credits | `credits.html` | Attribution for licensed stock photos |
| 404 | `404.html` | Not-found page |

Shared markup lives in `partials/` (head, nav, contact form, footer, icons) and is inlined at build time.
Shared behaviour (smooth scroll, nav, page transitions, reveals, forms) is in `src/common.js`.

## Run it

```bash
npm install
npm run dev       # local dev server
npm run build     # production build → dist/
npm run preview   # serve the build
```

Netlify builds and deploys from `netlify.toml`.

## Editing content

- **Business details:** `src/config.js`: WhatsApp number, email, Instagram, Facebook.
- **Stones:** `src/stones.js`: every listing is marked `sample: true` until real details are filled in.
  - Photos go in `public/images/stones/` and are listed in `images: [...]`.
  - Without photos, a drawn illustration is shown.
  - Two listings currently use freely licensed Wikimedia Commons photos (credited via `photo: {...}`). Replace them with your own photos and delete the `photo` field.
- **Inquiries:** Netlify Forms (form name `inquiry`). Submissions appear under Netlify → Forms. Add an email notification there.
