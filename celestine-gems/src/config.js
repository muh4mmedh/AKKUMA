// ─────────────────────────────────────────────────────────────
//  CelestineGems — edit your business details here.
//  Everything marked TODO is a placeholder until you fill it in.
// ─────────────────────────────────────────────────────────────

export const site = {
  brand: 'CelestineGems',
  tagline: 'Ceylon · Quality · Trust',

  // TODO: WhatsApp number in international format, digits only (e.g. '94771234567').
  // While empty, WhatsApp buttons fall back to an Instagram DM.
  whatsappNumber: '',

  // TODO: business email (e.g. 'hello@celestinegems.com'). Empty = email link hidden.
  email: '',

  // TODO: form endpoint, e.g. a free Formspree form: 'https://formspree.io/f/abcdwxyz'.
  // While empty, the inquiry form opens the visitor's email app (if `email` is set)
  // or WhatsApp / Instagram as a last resort.
  formEndpoint: '',

  instagram: 'celestinegems_',
  // TODO: confirm your Facebook page URL.
  facebookUrl: 'https://www.facebook.com/Celestinegems',
};

// Featured stones. `colors` = [deep, mid, light] used to render the placeholder gem art.
// Add `image: '/stones/your-photo.jpg'` (file in /public/stones) to show a real photo instead.
// Set `sample: false` once a listing has real details.
export const stones = [
  {
    name: 'Royal Blue Sapphire',
    carat: '2.10',
    treatment: 'Unheated',
    cut: 'Cushion',
    shape: 'cushion',
    colors: ['#071c78', '#2458ff', '#a9c6ff'],
    sample: true,
  },
  {
    name: 'Cornflower Blue Sapphire',
    carat: '1.85',
    treatment: 'Heated',
    cut: 'Oval',
    shape: 'oval',
    colors: ['#14309a', '#4c7dff', '#c4d6ff'],
    sample: true,
  },
  {
    name: 'Vivid Green Gemstone',
    carat: '1.20',
    treatment: 'On request',
    cut: 'Emerald cut',
    shape: 'emerald',
    colors: ['#04501f', '#14b84a', '#b6ffcb'],
    sample: true,
  },
  {
    name: 'Golden Yellow Sapphire',
    carat: '4.60',
    treatment: 'Unheated',
    cut: 'Rough',
    shape: 'rough',
    colors: ['#a86a00', '#f2b632', '#fff0b8'],
    sample: true,
  },
  {
    name: 'Padparadscha Sapphire',
    carat: '1.05',
    treatment: 'Unheated',
    cut: 'Oval',
    shape: 'oval',
    colors: ['#b8434a', '#f5866f', '#ffd8c6'],
    sample: true,
  },
  {
    name: 'Pink Sapphire',
    carat: '0.95',
    treatment: 'Heated',
    cut: 'Round brilliant',
    shape: 'round',
    colors: ['#8e1457', '#e8519b', '#ffd0e6'],
    sample: true,
  },
];
