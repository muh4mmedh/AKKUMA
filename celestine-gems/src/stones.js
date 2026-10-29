// ─────────────────────────────────────────────────────────────
//  Inventory. Every stone here is a SAMPLE listing — replace with real stock.
//
//  slug        URL of the stone page: /stones/<slug>
//  shape       cut used for the placeholder artwork:
//              'round' | 'oval' | 'cushion' | 'emerald' | 'rough'
//  colors      [deep, mid, light] — artwork colours and card accents
//  images      real photos, e.g. ['/images/stones/royal-blue-1.jpg', …] (files in /public/images/stones).
//              The first one is used on cards; all of them on the stone page.
//              While empty, the drawn artwork is shown.
//  photo       credit for licensed stock photos: { author, license, source }.
//              Shown under the photo and on /credits. Remove it once you use your own photos.
//  status      'available' | 'reserved' | 'sold'
//  sample      set to false once the details are real
// ─────────────────────────────────────────────────────────────

export const stones = [
  {
    slug: 'royal-blue-sapphire-2-10ct',
    name: 'Royal Blue Sapphire',
    family: 'Blue',
    carat: 2.1,
    treatment: 'Unheated',
    shape: 'cushion',
    cut: 'Cushion',
    dimensions: '7.6 × 7.2 × 4.9 mm',
    clarity: 'Eye clean',
    colors: ['#0a20b8', '#2a55ff', '#a9c6ff'],
    status: 'available',
    featured: true,
    sample: true,
    description:
      'A saturated royal blue with even colour across the table and lively brilliance from a well-proportioned cushion cut. Untreated — exactly as it left the gravel.',
  },
  {
    slug: 'cornflower-blue-sapphire-1-85ct',
    name: 'Cornflower Blue Sapphire',
    family: 'Blue',
    carat: 1.85,
    treatment: 'Heated',
    shape: 'oval',
    cut: 'Oval',
    dimensions: '8.4 × 6.6 × 4.2 mm',
    clarity: 'Eye clean',
    colors: ['#2448d8', '#5b84ff', '#cddcff'],
    status: 'available',
    featured: true,
    sample: true,
    description:
      'The soft, velvety cornflower blue Ceylon is famous for. Traditional heat treatment brings out an even tone that glows in daylight and candlelight alike.',
  },
  {
    slug: 'ceylon-blue-sapphire-3-02ct',
    name: 'Ceylon Blue Sapphire',
    family: 'Blue',
    carat: 3.02,
    treatment: 'Unheated',
    shape: 'oval',
    cut: 'Oval',
    dimensions: '9.8 × 7.7 × 5.1 mm',
    clarity: 'Very slightly included',
    colors: ['#0f2cc8', '#3d6bff', '#b4cbff'],
    status: 'reserved',
    featured: false,
    sample: true,
    description:
      'A bright, open Ceylon blue in a generous three-carat size — a centre stone for an engagement ring or statement pendant.',
  },
  {
    slug: 'vivid-blue-sapphire-1-12ct',
    name: 'Vivid Blue Sapphire',
    family: 'Blue',
    carat: 1.12,
    treatment: 'Heated',
    shape: 'round',
    cut: 'Round brilliant',
    dimensions: '6.4 × 6.4 × 4.0 mm',
    clarity: 'Eye clean',
    colors: ['#0b1fa8', '#2350ff', '#9fbcff'],
    status: 'available',
    featured: false,
    sample: true,
    description: 'A precision-cut round with a crisp, vivid blue — ideal for solitaires and halo settings.',
  },
  {
    slug: 'padparadscha-sapphire-1-05ct',
    name: 'Padparadscha Sapphire',
    family: 'Padparadscha',
    carat: 1.05,
    treatment: 'Unheated',
    shape: 'oval',
    cut: 'Oval',
    dimensions: '7.1 × 5.4 × 3.6 mm',
    clarity: 'Eye clean',
    colors: ['#c2414a', '#ff8a70', '#ffd9c7'],
    status: 'available',
    featured: true,
    sample: true,
    description:
      'The lotus-blossom sapphire: a delicate balance of pink and orange that is found almost exclusively in Sri Lanka.',
  },
  {
    slug: 'rough-sapphire-parcel-4-60ct',
    name: 'Rough Sapphire Parcel',
    family: 'Mixed',
    carat: 4.6,
    treatment: 'Unheated',
    shape: 'rough',
    cut: 'Rough (5 pcs)',
    dimensions: '8–12 mm per crystal',
    clarity: 'Facet grade',
    colors: ['#8e3a6b', '#e8c25a', '#fff1d6'],
    status: 'available',
    featured: true,
    sample: true,
    images: ['/images/stones/rough-sapphires-mixed.webp'],
    photo: {
      author: 'Azuncha',
      license: 'CC BY-SA 3.0',
      source: 'https://commons.wikimedia.org/wiki/File:Sapphire01.jpg',
    },
    description:
      'Five natural rough sapphire crystals in yellow, pink and near-colourless tones — for cutters and designers who want to choose their own cut.',
  },
  {
    slug: 'canary-yellow-sapphire-2-48ct',
    name: 'Canary Yellow Sapphire',
    family: 'Yellow',
    carat: 2.48,
    treatment: 'Heated',
    shape: 'oval',
    cut: 'Oval',
    dimensions: '9.0 × 7.0 × 4.8 mm',
    clarity: 'Eye clean',
    colors: ['#c88a00', '#ffd23a', '#fff6c2'],
    status: 'available',
    featured: true,
    sample: true,
    images: ['/images/stones/yellow-sapphire-oval.webp'],
    photo: {
      author: 'Gemsphoto',
      license: 'CC BY-SA 3.0',
      source: 'https://commons.wikimedia.org/wiki/File:Yellow_sapphire_oval_gemstone.JPG',
    },
    description: 'A bright canary yellow with a sunny, even body colour and lively brilliance from a well-cut oval.',
  },
  {
    slug: 'pink-sapphire-0-95ct',
    name: 'Pink Sapphire',
    family: 'Pink',
    carat: 0.95,
    treatment: 'Heated',
    shape: 'round',
    cut: 'Round brilliant',
    dimensions: '6.0 × 6.0 × 3.8 mm',
    clarity: 'Eye clean',
    colors: ['#a3125f', '#ff4fa3', '#ffd0e6'],
    status: 'available',
    featured: true,
    sample: true,
    description: 'A lively hot pink that pairs beautifully with rose gold.',
  },
  {
    slug: 'violet-sapphire-1-60ct',
    name: 'Violet Sapphire',
    family: 'Purple',
    carat: 1.6,
    treatment: 'Unheated',
    shape: 'oval',
    cut: 'Oval',
    dimensions: '7.8 × 6.1 × 4.1 mm',
    clarity: 'Eye clean',
    colors: ['#4a1aa8', '#8a55ff', '#dccbff'],
    status: 'available',
    featured: false,
    sample: true,
    description: 'A rich violet that shifts towards blue under daylight — a distinctive, untreated Ceylon stone.',
  },
  {
    slug: 'green-sapphire-1-20ct',
    name: 'Green Sapphire',
    family: 'Green',
    carat: 1.2,
    treatment: 'Unheated',
    shape: 'emerald',
    cut: 'Emerald cut',
    dimensions: '7.2 × 5.3 × 3.9 mm',
    clarity: 'Eye clean',
    colors: ['#04612a', '#1fd065', '#c2ffd6'],
    status: 'available',
    featured: false,
    sample: true,
    description: 'A clean step-cut green with long, mirror-like facets that show off its clarity.',
  },
  {
    slug: 'white-sapphire-1-50ct',
    name: 'White Sapphire',
    family: 'White',
    carat: 1.5,
    treatment: 'Heated',
    shape: 'round',
    cut: 'Round brilliant',
    dimensions: '7.0 × 7.0 × 4.4 mm',
    clarity: 'Eye clean',
    colors: ['#7f8fb8', '#e6ecff', '#ffffff'],
    status: 'sold',
    featured: false,
    sample: true,
    description: 'A bright, colourless sapphire — a durable natural alternative for bridal jewellery.',
  },
  {
    slug: 'teal-blue-sapphire-2-25ct',
    name: 'Teal Blue Sapphire',
    family: 'Blue',
    carat: 2.25,
    treatment: 'Unheated',
    shape: 'emerald',
    cut: 'Emerald cut',
    dimensions: '8.6 × 6.4 × 4.6 mm',
    clarity: 'Very slightly included',
    colors: ['#04517a', '#14a3c8', '#bff2ff'],
    status: 'available',
    featured: false,
    sample: true,
    description: 'A modern blue-green teal in a clean step cut — popular with contemporary jewellery designers.',
  },
];

export const findStone = (slug) => stones.find((s) => s.slug === slug);

export const formatCarat = (carat) => `${carat.toFixed(2)} ct`;

export const statusLabel = { available: 'Available', reserved: 'Reserved', sold: 'Sold' };

/** Stones that suit someone looking at `stone`: same colour family first, then same treatment. */
export function similarStones(stone, count = 3) {
  const score = (s) => (s.family === stone.family ? 2 : 0) + (s.treatment === stone.treatment ? 1 : 0) + (s.status === 'available' ? 0.5 : 0);
  return stones
    .filter((s) => s.slug !== stone.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count);
}
