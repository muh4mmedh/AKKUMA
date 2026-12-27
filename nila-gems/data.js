/* Nila Gems: a made-up shop with sample stones, prices and people.
   A loose stone (`gem`) is one of a kind unless it has a stock number. `mm` is its real size, so stones can be shown to scale.
   `room` is the colour the page takes while the stone is in front of you; the rooms are in style.css.
   `hard` is the Mohs hardness, and `heat` says plainly what has been done to the stone. Prices are whole rupees and include VAT. */
const at = (h, m = 0) => h * 60 + m;

/* A photograph is 1400 px on its long side. These are not, so this is how wide they are: the browser needs to know that to pick the right file. */
export const WIDE = { 'antique-row': 2200, 'araliya-ring': 1248, bench: 1220, boxed: 1800, 'emerald-band': 1300, 'emerald-three': 1300, field: 1364, gravel: 1500, 'lagoon-ring': 1240, measure: 1190, microscope: 1163, 'on-paper': 1700, 'opal-ring': 1300, 'peridot-ring': 1300, 'rope-ring': 1196, 'ruby-ring': 1248, 'sapphire-held': 1700, 'sapphire-side': 1500, 'sapphire-tilt': 1500, saw: 1900, setting: 1087, shop: 1800, tweezers: 1900, wheel: 1280 };

const gem = (id, kind, name, hue, room, cut, ct, mm, price, hard, heat, from, desc, more = {}) => ({
  id, cat: 'stones', brand: kind, gem: name, name: `${name}, ${ct.toFixed(2)}\u00a0ct`, line: `${cut}, ${mm.join(' × ')} mm`, hue, room, cut, ct, mm, price, hard, heat, from, desc, img: id,
  stock: 1, reorder: 0, single: !more.stock, cost: Math.round(price * .68 / 100) * 100, warranty: '14 days to change your mind',
  specs: [['Weight', `${ct.toFixed(2)} carats`], ['Size', `${mm.join(' × ')} mm`], ['Cut', cut], ['Colour', hue[0].toUpperCase() + hue.slice(1)], ['Clarity', more.clear || 'Clean to the eye'], ['Treatment', heat], ['Found near', from], ['Sample report', `NG-${2400 + (id.length * 37 + Math.round(ct * 100)) % 590}`]], ...more,
});

const stones = [
  /* red */
  gem('garnet-oval', 'Garnet', 'Red garnet', 'red', 'garnet', 'Oval', 3.1, [9.6, 7.9], 46500, 7.2, 'None', 'Pelmadulla', 'A deep wine red that lights up in the middle. Garnets are almost never treated, so this is the colour it had in the ground.', { pop: 74 }),
  gem('garnet-step', 'Garnet', 'Red garnet', 'red', 'blush', 'Emerald cut', 3.42, [9.1, 7.2], 49800, 7.2, 'None', 'Pelmadulla', 'Long flat steps make it look calm and glassy. There are two hairline marks on the top, and the price allows for them.', { clear: 'Clean inside, two fine marks on top', pop: 58 }),
  gem('garnet-round', 'Garnet', 'Red garnet', 'red', 'garnet', 'Round', 3.6, [9.2, 9.2], 52000, 7.2, 'None', 'Embilipitiya', 'Cut a little deep, so it sits almost black until your hand moves. Then it flashes red.', { pop: 55 }),
  /* orange */
  gem('hessonite', 'Garnet', 'Hessonite garnet', 'orange', 'ember', 'Oval', 4.25, [10.6, 8.9], 78000, 7.2, 'None', 'Okkampitiya', 'Cinnamon stone to most of the world, gomedha at home. Look closely and the inside swirls like syrup in warm water.', { clear: 'The swirl that all hessonite has', pop: 88 }),
  gem('brown-opal', 'Opal', 'Brown opal', 'orange', 'fire', 'Oval dome', 9.2, [17, 13], 145000, 6, 'None', 'Shewa, Ethiopia', 'Tilt it and red runs across the whole stone. It comes from Ethiopia, not from here, and we would rather say so.', { pop: 83 }),
  gem('golden-topaz', 'Topaz', 'Golden topaz', 'orange', 'coral', 'Baguette', 3.3, [10, 7], 54000, 8, 'None', 'Ratnapura', 'The warm colour of tea held up to a window. It has straight sides, so it suits a plain, modern ring.', { pop: 57 }),
  /* yellow */
  gem('honey-zircon', 'Zircon', 'Honey zircon', 'yellow', 'honey', 'Marquise', 5.6, [18.2, 7.1], 88000, 7.5, 'Heated', 'Rakwana', 'Zircon splits light almost as well as diamond, so the edges throw small rainbows. It can chip, so we like it best in a pendant.', { pop: 79, frail: true }),
  gem('citrine', 'Quartz', 'Citrine', 'yellow', 'honey', 'Oval', 5.9, [13, 11], 32000, 7, 'Heated', 'Minas Gerais, Brazil', 'Big, warm and easy on the pocket. This is where many people start.', { stock: 4, reorder: 1, pop: 66 }),
  gem('yellow-sapphire', 'Sapphire', 'Yellow sapphire', 'yellow', 'sun', 'Emerald cut', 4.02, [9.9, 7.7], 1180000, 9, 'None', 'Pelmadulla', 'Butter yellow from edge to edge, and never heated. Cutters lose more of the stone to make this shape, so you do not see it often.', { pop: 90 }),
  gem('chrysoberyl', 'Chrysoberyl', 'Chrysoberyl', 'yellow', 'olive', 'Cushion', 3.6, [9, 8], 185000, 8.5, 'None', 'Elahera', 'Only sapphire is harder than this, of all the stones we sell. It is one to wear every day and forget about.', { pop: 52 }),
  /* green */
  gem('mint-tourmaline', 'Tourmaline', 'Mint tourmaline', 'green', 'leaf', 'Cushion', 2.15, [7.8, 7.6], 165000, 7.2, 'None', 'Kolonne', 'Pale mint with a great deal of white light in it. It looks twice as bright in the evening as it does at noon.', { pop: 86 }),
  gem('green-quartz', 'Quartz', 'Green quartz', 'green', 'mint', 'Heart', 6.4, [13, 13], 38000, 7, 'Heated', 'Minas Gerais, Brazil', 'Amethyst that turned green in the oven. The colour stays, but keep it off a sunny windowsill.', { stock: 3, reorder: 1, pop: 48 }),
  /* blue */
  gem('aquamarine', 'Beryl', 'Aquamarine', 'blue', 'sea', 'Oval', 7.3, [14, 12], 212000, 7.7, 'None', 'Elahera', 'The colour of shallow water over sand. It is a large, open stone with nothing inside to hide.', { pop: 91 }),
  gem('teal-sapphire', 'Sapphire', 'Teal sapphire', 'blue', 'teal', 'Round', 2.4, [8, 8], 540000, 9, 'None', 'Kolonne', 'Green from one side and blue from the other. No two people name its colour the same way.', { pop: 80 }),
  gem('blue-zircon', 'Zircon', 'Blue zircon', 'blue', 'topaz', 'Round', 2.9, [8, 8], 58000, 7.5, 'Heated', 'Ratanakiri, Cambodia', 'All blue zircon starts out brown and is heated to this. It has more fire than anything else at the price.', { stock: 4, reorder: 1, pop: 62, frail: true }),
  gem('topaz-heart', 'Topaz', 'Sky topaz', 'blue', 'topaz', 'Heart', 3.4, [9, 9], 29500, 8, 'Irradiated and heated', 'Ratnapura', 'A heart is hard to cut evenly. This one matches from side to side, which is the first thing to look for.', { pop: 60 }),
  gem('london-topaz', 'Topaz', 'London blue topaz', 'blue', 'topaz', 'Pear', 8.6, [14, 11], 64000, 8, 'Irradiated and heated', 'Ratnapura', 'Topaz this blue has always been treated. It is safe, it lasts for good, and it is why a stone this size costs what it does.', { pop: 84 }),
  gem('blue-sapphire', 'Sapphire', 'Blue sapphire', 'blue', 'sapphire', 'Cushion', 6.02, [10.9, 10.7], 4350000, 9, 'None', 'Elahera', 'Cornflower at the edges and ink in the middle. We cut it in Ratnapura to keep the blue even, and it has never been heated.', { imgs: ['sapphire-side', 'sapphire-tilt', 'sapphire-held'], pop: 99 }),
  gem('pale-sapphire', 'Sapphire', 'Pale blue sapphire', 'blue', 'sky', 'Trillion', 1.92, [7.7, 7.6], 465000, 9, 'Heated', 'Rakwana', 'Three sides send light back faster than four. It was heated, as most sapphires are, and it is priced for that. Shown in its holder.', { pop: 71 }),
  /* violet */
  gem('amethyst-step', 'Quartz', 'Amethyst', 'violet', 'violet', 'Emerald cut', 12.1, [16, 12], 48500, 7, 'None', 'Balangoda', 'Tall and quiet, with long steps that open like a corridor. One for a bold ring or a plain pendant.', { pop: 61 }),
  gem('violet-spinel', 'Spinel', 'Violet spinel', 'violet', 'lilac', 'Emerald cut', 3.1, [9.4, 7], 235000, 8, 'None', 'Elahera', 'Jewellers love spinel more than most people know. It is bright, tough and hardly ever treated.', { pop: 77 }),
  gem('amethyst-kite', 'Quartz', 'Amethyst', 'violet', 'violet', 'Kite', 9.6, [17, 15], 43000, 7, 'None', 'Balangoda', 'The rough was this shape already, so the cutter followed it. You will not find a second one.', { pop: 45 }),
  gem('amethyst-cushion', 'Quartz', 'Amethyst', 'violet', 'lilac', 'Cushion', 16.2, [16, 16], 64000, 7, 'None', 'Balangoda', 'Sixteen carats, with pink light in one corner and near black in the other. It covers a finger.', { pop: 85 }),
  gem('amethyst-oval', 'Quartz', 'Amethyst', 'violet', 'violet', 'Oval', 14.8, [18, 13], 59000, 7, 'None', 'Eheliyagoda', 'Wide and shallow, so it lies flat on the hand for its size. The purple gathers at both ends.', { pop: 59 }),
  gem('amethyst-pear', 'Quartz', 'Amethyst', 'violet', 'lilac', 'Pear', 11.3, [18, 13], 47000, 7, 'None', 'Eheliyagoda', 'A long drop that was cut to hang. Put it on a chain and the point finds the middle by itself.', { pop: 50 }),
  gem('rhodolite', 'Garnet', 'Rhodolite garnet', 'violet', 'plum', 'Pear', 8.9, [16, 11], 96000, 7.2, 'None', 'Okkampitiya', 'Rhodolite sits between red and violet, which sets it apart from other garnets. This one is large enough for a pendant with nothing else on it.', { pop: 64 }),
  /* pink */
  gem('pink-spinel', 'Spinel', 'Pink spinel', 'pink', 'plum', 'Oval', 2.2, [8.2, 6.9], 310000, 8, 'None', 'Ratnapura', 'Orchid pink, with a few natural feathers you can find with a loupe. They are how you know that it grew in the ground.', { clear: 'Small feathers under a loupe', pop: 73 }),
  gem('pink-sapphire', 'Sapphire', 'Pink sapphire', 'pink', 'rose', 'Cushion', 3.05, [8.9, 7.6], 920000, 9, 'None', 'Ratnapura', 'Pink with a drop of violet in it, and never heated. It holds its colour under office lights, which many pinks do not.', { pop: 93 }),
  gem('padparadscha', 'Sapphire', 'Padparadscha sapphire', 'pink', 'coral', 'Pear', 1.86, [8.4, 6.6], 1650000, 9, 'None', 'Okkampitiya', 'Neither pink nor orange. The name comes from the lotus, and nowhere is better known for it than this island.', { pop: 95 }),
  /* white */
  gem('opal-trillion', 'Opal', 'White opal', 'white', 'night', 'Trillion dome', 7.7, [16, 16], 168000, 6, 'None', 'Welo, Ethiopia', 'Green and orange run along the edges and meet at the points. Keep it away from oil and soap and it will stay like this.', { pop: 87 }),
  gem('opal-oval', 'Opal', 'White opal', 'white', 'night', 'Oval dome', 12, [18, 15], 125000, 6, 'None', 'Welo, Ethiopia', 'Milky, with small fires that only show when it moves. Twelve carats, and it weighs next to nothing.', { pop: 63 }),
  gem('matara', 'Zircon', 'Matara diamond', 'white', 'moon', 'Round', 2.6, [7.7, 7.7], 36000, 7.5, 'Heated', 'Matara', 'It is colourless zircon. Matara called it a diamond long ago and the name stayed. It is not one, but it sparkles like one.', { stock: 5, reorder: 2, pop: 70, frail: true }),
  gem('white-round', 'Sapphire', 'White sapphire', 'white', 'night', 'Round', 1.36, [6.6, 6.6], 112000, 9, 'Heated', 'Rakwana', 'The hard, clear choice for an engagement ring when a diamond is not what you want.', { stock: 2, reorder: 1, pop: 68 }),
  gem('white-heart', 'Sapphire', 'White sapphire', 'white', 'night', 'Heart', 1.42, [7.1, 7], 118000, 9, 'Heated', 'Rakwana', 'A small heart with a sharp point and a deep notch. Those two details are what make a heart read as one.', { pop: 44 }),
  gem('white-cushion', 'Sapphire', 'White sapphire', 'white', 'moon', 'Cushion', 1.55, [6.8, 6.7], 118000, 9, 'Heated', 'Rakwana', 'Soft corners and a broken, icy sparkle. It is hard enough to leave to your grandchildren.', { pop: 46 }),
  gem('white-topaz', 'Topaz', 'White topaz', 'white', 'moon', 'Round', 2, [8, 8], 9800, 8, 'None', 'Ratnapura', 'The honest way to a large clear stone. It is a little softer in its sparkle than sapphire, and a tenth of the price.', { stock: 8, reorder: 3, pop: 76 }),
];

/* ---------- jewellery: photographs, so `ar` holds the shape (width divided by height) ---------- */
const piece = (id, cat, name, line, room, price, stock, ar, desc, specs, more = {}) => ({ id, cat, name, line, room, price, stock, ar, desc, specs, img: id, photo: true, brand: more.brand || '', reorder: 1, warranty: cat === 'rough' ? '14 days to change your mind' : 'Checked and cleaned free every year', cost: Math.round(price * .62 / 100) * 100, ...more });
const ring = (id, name, line, room, price, stock, ar, metal, stone, desc, more = {}) => piece(id, 'rings', name, line, room, price, stock, ar, desc, [['Metal', metal], ['Stone', stone], ['Sizes', 'H to T, resized free'], ['Marked', metal.includes('gold') ? '750' : '925']], { ring: true, brand: metal, ...more });

const jewellery = [
  ring('halo-ring', 'Kandy halo ring', 'Blue sapphire and white sapphires', 'sapphire', 685000, 1, 1.424, '18K white gold', 'Blue sapphire, 1.9 ct', 'An oval sapphire in a square frame. The open shoulders let light in from the sides.', { pop: 96 }),
  ring('solitaire', 'Plain solitaire', 'One round diamond, six claws', 'coral', 560000, 2, 1, '18K rose gold', 'Diamond, 1.0 ct', 'One stone and one band. If you are not sure what they like, start here.', { pop: 94 }),
  ring('midnight-ring', 'Midnight ring', 'Dark blue sapphire, emerald cut', 'sky', 345000, 2, 1, '18K white gold', 'Blue sapphire, 1.4 ct', 'Almost black indoors, and royal blue the moment you step outside.', { pop: 89 }),
  ring('emerald-ring', 'Garden party ring', 'Emerald in two rows of white sapphires', 'leaf', 1240000, 1, 1, '18K white gold', 'Emerald, 2.8 ct', 'A big, happy ring for dressing up. It sits high, so it wants a hand that talks.', { pop: 81 }),
  ring('moonstone-ring', 'Meetiyagoda ring', 'Moonstone in a gold rim', 'sun', 88000, 3, 1.011, '18K yellow gold', 'Moonstone, 3.2 ct', 'Moonstone from the pits at Meetiyagoda, where the blue light in it is strongest. The rim keeps it safe.', { pop: 92 }),
  ring('sun-ring', 'Double halo ring', 'Yellow sapphire, two rows of white', 'night', 890000, 1, 1.048, '18K white gold', 'Yellow sapphire, 3.1 ct', 'Two rows of small stones hold a yellow one like a lamp in a window.', { pop: 82 }),
  ring('garnet-ring', 'Split band halo', 'Garnet and white sapphires', 'garnet', 172000, 2, 1.023, '18K yellow gold', 'Red garnet, 3.0 ct', 'The band parts in two before it reaches the stone, so a large ring still feels light.', { pop: 78 }),
  ring('spinel-ring', 'Orchid halo ring', 'Spinel on a fine rose gold band', 'plum', 398000, 1, 1.021, '18K rose gold', 'Pink spinel, 2.4 ct', 'Rose gold brings the pink forward. The band is thin on purpose.', { pop: 84 }),
  ring('emerald-three', 'Three greens', 'Three oval emeralds in a row', 'leaf', 420000, 1, .987, '18K yellow gold', 'Emerald, 2.2 ct in all', 'Three ovals that nearly match. We spent four months finding the third.', { pop: 75 }),
  ring('citrine-ring', 'Late sun ring', 'Citrine between two white sapphires', 'honey', 158000, 2, 1.15, '18K rose gold', 'Citrine, 4.1 ct', 'A warm oval with a cut stone on each side, like curtains.', { pop: 79 }),
  ring('lagoon-ring', 'Lagoon ring', 'Blue zircon, two small white stones', 'topaz', 126000, 3, 1, '18K rose gold', 'Blue zircon, 0.9 ct', 'A thin ring that stacks well. The blue is stronger than you expect from its size.', { pop: 72 }),
  ring('ruby-ring', 'Little ruby ring', 'Ruby in a plain gold rim', 'garnet', 265000, 2, 1, '18K yellow gold', 'Ruby, 1.3 ct', 'Smooth all round, so it never catches on a sleeve.', { pop: 69 }),
  ring('araliya-ring', 'Araliya ring', 'Five gold petals and a garnet', 'honey', 142000, 3, 1, '18K yellow gold', 'Red garnet, 0.8 ct', 'The temple flower, with a garnet where the yellow should be.', { pop: 74 }),
  ring('night-sky-ring', 'Night sky ring', 'Pear diamond on a band of sapphires', 'violet', 1480000, 1, .995, '18K white gold', 'Diamond, 0.9 ct, and 118 sapphires', 'The whole band is set by hand, one small blue stone at a time. It takes our setter nine days.', { pop: 86 }),
  ring('pear-ring', 'Raindrop halo', 'Pear white sapphire', 'teal', 236000, 2, 1.048, '18K white gold', 'White sapphire, 3.4 ct', 'Wear the point towards you or away from you. It changes the ring completely.', { pop: 76 }),
  ring('peridot-ring', 'New leaf ring', 'Peridot in a small halo', 'olive', 96000, 2, .987, '18K yellow gold', 'Peridot, 1.6 ct', 'August’s stone, the green of a leaf with the sun behind it.', { pop: 58 }),
  ring('rope-ring', 'Rope band ring', 'Amethyst on four fine bands', 'violet', 118000, 2, .986, '18K yellow gold', 'Amethyst, 2.0 ct', 'Four thin bands twist up to a square amethyst.', { pop: 56 }),
  ring('emerald-band', 'Green line band', 'A row of square emeralds', 'leaf', 188000, 2, .987, '18K yellow gold', 'Emerald, 0.8 ct in all', 'A row of small squares set flush, so you can wear it in the kitchen.', { pop: 60 }),
  ring('opal-ring', 'Opal garden ring', 'Opal with a border of emeralds', 'mint', 164000, 1, .987, '18K yellow gold', 'White opal, 2.6 ct', 'An opal in a hedge of small emeralds, from a drawing by a customer’s grandmother.', { pop: 71 }),
  ring('opal-silver', 'Old silver opal', 'Opal in carved silver', 'night', 58000, 2, .99, 'Sterling silver', 'White opal, 5.0 ct', 'Heavy, dark silver with a big dome of opal. Men buy it as often as women.', { pop: 65 }),
  ring('leaf-ring', 'Falling leaves ring', 'Fourteen topaz drops that move', 'sea', 46000, 2, 1, 'Sterling silver', 'Blue topaz, 7 ct in all', 'Every drop hangs on its own ring. It makes a soft sound when you type.', { pop: 54 }),
  ring('black-band', 'Black and gold band', 'Gold leaf under black enamel', 'sun', 38000, 5, 1, 'Sterling silver', 'No stone', 'A wide band with real gold leaf in the middle. Our most chosen ring for men.', { pop: 61 }),

  piece('sapphire-studs', 'earrings', 'Sapphire studs', 'Round blue sapphires', 'sea', 98000, 4, 1.059, 'Small enough to sleep in, blue enough to notice. The screws lock, so you will not lose one.', [['Metal', '18K white gold'], ['Stones', 'Blue sapphire, 1.1 ct in all'], ['Backs', 'Screw'], ['Marked', '750']], { pop: 90 }),
  piece('deco-drops', 'earrings', 'Cinema drops', 'Sapphires in a ring of baguettes', 'leaf', 1120000, 1, .815, 'Made after a pair from the 1930s. They swing in one piece, and they are lighter than they look.', [['Metal', '18K white gold'], ['Stones', 'Blue sapphire, 5.2 ct in all'], ['Length', '46 mm'], ['Marked', '750']], { pop: 77 }),
  piece('green-drops', 'earrings', 'Green onyx drops', 'Long drops with lace silver', 'mint', 64000, 2, 1, 'Two shades of green and a little lacework. These are for a wedding, and not only your own.', [['Metal', 'Sterling silver'], ['Stones', 'Green onyx'], ['Length', '72 mm'], ['Marked', '925']], { pop: 70 }),
  piece('halo-studs', 'earrings', 'Halo studs', 'White sapphires, set round', 'sky', 285000, 2, 1.433, 'A round stone with sixteen small ones about it, so it looks twice its size.', [['Metal', '18K white gold'], ['Stones', 'White sapphire, 2.4 ct in all'], ['Backs', 'Butterfly'], ['Marked', '750']], { pop: 75 }),
  piece('aqua-drops', 'earrings', 'Aquamarine drops', 'Round aquamarines on a gold hook', 'teal', 230000, 1, 1.238, 'Two clear pools that move when you laugh.', [['Metal', '18K rose gold'], ['Stones', 'Aquamarine, 9.0 ct in all'], ['Length', '24 mm'], ['Marked', '750']], { pop: 62 }),
  piece('garnet-studs', 'earrings', 'Garnet rose studs', 'Round garnets in a petal claw', 'plum', 22500, 6, 1, 'Three claws shaped like petals hold a dark red garnet.', [['Metal', 'Sterling silver'], ['Stones', 'Red garnet, 3.0 ct in all'], ['Backs', 'Butterfly'], ['Marked', '925']], { pop: 83 }),
  piece('pearl-leaf', 'earrings', 'Whale tail pearls', 'Freshwater pearls and grey enamel', 'rose', 18500, 5, 1.07, 'Some see leaves and some see the whales off Mirissa. We only made the earrings.', [['Metal', 'Gold on silver'], ['Stones', 'Freshwater pearl, 7 mm'], ['Backs', 'Butterfly'], ['Marked', '925']], { pop: 68 }),

  piece('crescent', 'pendants', 'Crescent pendant', 'Mother of pearl, 45 cm chain', 'moon', 42000, 4, .926, 'Half of our name. It is a sliver of shell in a gold rim that shifts from white to pink.', [['Metal', '18K yellow gold'], ['Stone', 'Mother of pearl'], ['Chain', '45 cm'], ['Marked', '750']], { pop: 88 }),
  piece('full-moon', 'pendants', 'Full moon pendant', 'Mother of pearl, 45 cm chain', 'moon', 38000, 5, .926, 'The other half. Wear it with the crescent at two lengths, or give one away.', [['Metal', '18K yellow gold'], ['Stone', 'Mother of pearl'], ['Chain', '45 cm'], ['Marked', '750']], { pop: 85 }),
  piece('emerald-pendant', 'pendants', 'Emerald cluster', 'Emerald in a double crown', 'leaf', 760000, 1, 1.44, 'You can see a garden inside the emerald. Cutters call it exactly that, and no two gardens match.', [['Metal', '18K white gold'], ['Stone', 'Emerald, 3.6 ct'], ['Chain', '50 cm'], ['Marked', '750']], { pop: 78 }),
  piece('sapphire-set', 'pendants', 'Seven sapphires', 'Necklace and earrings', 'sapphire', 2650000, 1, .758, 'A line of small flowers and three deep blue drops. The earrings come with it.', [['Metal', '18K white gold'], ['Stones', 'Blue sapphire, 9.4 ct in all'], ['Necklace', '42 cm'], ['Marked', '750']], { pop: 80 }),
  piece('citrine-pendant', 'pendants', 'Honey drop', 'Citrine pear, gold chain', 'sun', 84000, 2, .99, 'A fat drop of honey on a chain. It looks best against plain cotton.', [['Metal', '18K yellow gold'], ['Stone', 'Citrine, 6.2 ct'], ['Chain', '50 cm'], ['Marked', '750']], { pop: 64 }),
  piece('pink-pear', 'pendants', 'Pink pear on a chain', 'Pink topaz, heavy gold chain', 'coral', 36500, 4, .953, 'A small stone on a big chain, which is the right way round.', [['Metal', 'Gold on silver'], ['Stone', 'Pink topaz, 2.1 ct'], ['Chain', '40 cm'], ['Marked', '925']], { pop: 72 }),
  piece('onyx-pendant', 'pendants', 'Green window', 'Green onyx in gold', 'leaf', 57000, 3, 1, 'A flat green window with a gold frame. It is simple enough for every day.', [['Metal', '18K yellow gold'], ['Stone', 'Green onyx, 8.0 ct'], ['Chain', 'Sold without one'], ['Marked', '750']], { pop: 59 }),
  piece('lapis-flower', 'pendants', 'Lapis flower', 'Four petals of lapis', 'sapphire', 26000, 4, 1.02, 'Four pieces of lapis, cut from one stone so the blues agree.', [['Metal', 'Sterling silver'], ['Stone', 'Lapis lazuli'], ['Chain', '50 cm'], ['Marked', '925']], { pop: 63 }),
  piece('turquoise-bird', 'pendants', 'Turquoise bird', 'Carved by hand', 'teal', 31500, 2, 1.02, 'One bird from one piece of turquoise. The feathers are cut with a wheel the size of a coin.', [['Metal', 'Sterling silver'], ['Stone', 'Turquoise'], ['Chain', '50 cm'], ['Marked', '925']], { pop: 66 }),

  piece('ice-bracelet', 'bracelets', 'Ice bracelet', 'Pears and rounds of white topaz', 'night', 148000, 1, 1.459, 'Thirty-one white topaz, every one held by claws so thin that you only see the stones.', [['Metal', '18K white gold'], ['Stones', 'White topaz, 22 ct in all'], ['Length', '18 cm'], ['Marked', '750']], { pop: 69 }),
  piece('pearl-bracelet', 'bracelets', 'Pearls and one topaz', 'Freshwater pearls, 18 cm', 'lilac', 34000, 3, 1.235, 'A row of small pearls with one blue topaz where your pulse is.', [['Metal', 'Sterling silver'], ['Stones', 'Freshwater pearl, blue topaz'], ['Length', '18 cm'], ['Marked', '925']], { pop: 74 }),
  piece('candy-bracelet', 'bracelets', 'Tourmaline beads', 'Pink and sea blue, on silk', 'rose', 21500, 4, 1.19, 'Loose tourmaline in every pink that we had, strung on silk.', [['Clasp', 'Sterling silver'], ['Stones', 'Tourmaline and apatite'], ['Length', '17 to 19 cm'], ['String', 'Silk, restrung free once']], { pop: 67 }),
  piece('kyanite-bracelet', 'bracelets', 'Kyanite beads', 'Kyanite and labradorite', 'topaz', 17500, 5, 1.562, 'Slate blue beads next to grey ones that flash when they turn.', [['Clasp', 'Sterling silver'], ['Stones', 'Kyanite and labradorite'], ['Length', '18 cm'], ['String', 'Steel wire']], { pop: 57 }),
  piece('bee-bracelet', 'bracelets', 'Moonstone and bee', 'Moonstone, garnet, gold beads', 'sapphire', 24000, 4, 1.077, 'White moonstone with dark garnet, and a small gold bee.', [['Clasp', 'Stretch cord'], ['Stones', 'Moonstone and garnet'], ['Length', '17 cm'], ['Beads', 'Gold on silver']], { pop: 71 }),

  piece('lapis', 'rough', 'Lapis, tumbled', 'A bag of 250 g', 'sapphire', 5800, 24, .68, 'Deep blue with flecks of gold that are really pyrite. Good on a desk, better in a pocket.', [['Weight', '250 g, about 9 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Badakhshan, Afghanistan']], { reorder: 6, pop: 60 }),
  piece('rose-quartz', 'rough', 'Rose quartz, tumbled', 'A bag of 250 g', 'rose', 3900, 38, .707, 'Soft pink and slightly cloudy. The sun fades it, so give it a shady shelf.', [['Weight', '250 g, about 14 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Madagascar']], { reorder: 8, pop: 65 }),
  piece('amethyst-pebbles', 'rough', 'Amethyst, tumbled', 'A bag of 200 g', 'lilac', 4800, 27, .609, 'The same stone as our big amethysts, before anyone cut it.', [['Weight', '200 g, about 4 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Balangoda']], { reorder: 6, pop: 62 }),
  piece('citrine-pebbles', 'rough', 'Citrine, tumbled', 'A bag of 200 g', 'sun', 6400, 16, .713, 'Two dozen small pieces like honey sweets. Please do not eat them.', [['Weight', '200 g, about 24 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Minas Gerais, Brazil']], { reorder: 6, pop: 53 }),
  piece('aventurine', 'rough', 'Aventurine, tumbled', 'A bag of 200 g', 'leaf', 3900, 31, .722, 'Bright green with a faint glitter, which is mica inside the quartz.', [['Weight', '200 g, about 4 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Mysuru, India']], { reorder: 8, pop: 49 }),
  piece('turquoise', 'rough', 'Turquoise, tumbled', 'A bag of 250 g', 'teal', 5200, 3, .665, 'Sky blue with brown veins. The veins are the rock it grew in.', [['Weight', '250 g, about 13 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Hubei, China']], { reorder: 6, pop: 51 }),
  piece('red-jasper', 'rough', 'Red jasper, tumbled', 'A bag of 250 g', 'ember', 3400, 42, .699, 'Brick red with pale lines, heavier than it looks.', [['Weight', '250 g, about 9 stones'], ['Finish', 'Tumbled smooth'], ['Comes from', 'Rajasthan, India']], { reorder: 8, pop: 47 }),
  piece('rough-garnet', 'rough', 'Garnet, straight from the pit', 'Ten pieces, washed only', 'garnet', 28000, 6, 1.46, 'Uncut garnet from Embilipitiya. Hold a piece up to a lamp before you decide what to do with it.', [['Weight', '40 carats in all'], ['Finish', 'Washed, not cut'], ['Comes from', 'Embilipitiya']], { reorder: 2, pop: 70 }),
  piece('loupe', 'rough', 'Folding loupe', '10 times, for your pocket', 'moon', 4900, 19, 1.5, 'The same strength that gem dealers use. Look for feathers, fingerprints and colour lines.', [['Strength', '10×'], ['Lens', '18 mm, three layers'], ['Case', 'Black metal']], { reorder: 5, pop: 82, warranty: '1 year' }),
  piece('ring-box', 'rough', 'White ring box', 'Room for two rings', 'honey', 6500, 14, .792, 'Closes with a soft click. We can put your initials on the lid in a day.', [['Size', '7 × 7 × 5 cm'], ['Inside', 'Grey velvet'], ['Fits', 'Two rings']], { reorder: 4, pop: 55 }),
  piece('velvet-box', 'rough', 'Six-sided velvet box', 'For the day you ask', 'olive', 7200, 9, 1.006, 'Small enough to hide in a trouser pocket, which is the whole point.', [['Size', '5 × 5 × 5 cm'], ['Inside', 'Velvet'], ['Fits', 'Two rings']], { reorder: 4, pop: 58 }),
];

/* ---------- have it set: what can go round a stone. Hidden from the shop's shelves, sold with a stone. ----------
   `gold` is what 18K gold adds to the silver price. `hold` is how well it protects a soft stone. `bench` opens a job in the back office. */
const setting = (id, short, line, price, gold, hold, img, ar) => ({ id: `set-${id}`, cat: 'settings', short, name: `${short} setting`, line, price, gold, hold, img, ar, photo: true, service: true, bench: true, hidden: true, stock: 0, warranty: 'Claws checked free every year', cost: Math.round(price * .5 / 100) * 100, specs: [], desc: '' });
const settings = [
  setting('solitaire', 'Solitaire', 'The stone alone on a plain band', 18500, 98000, 1, 'solitaire', 1),
  setting('rim', 'Rim', 'A smooth edge of metal all round', 22000, 112000, 3, 'moonstone-ring', 1.011),
  setting('halo', 'Halo', 'A ring of small white sapphires', 58000, 128000, 2, 'halo-ring', 1.424),
  setting('three', 'Three stones', 'A white sapphire on each side', 64000, 124000, 2, 'citrine-ring', 1.15),
  setting('lit', 'Lit band', 'Small white sapphires down the band', 46000, 116000, 1, 'spinel-ring', 1.021),
  setting('pendant', 'Pendant', 'On a 45 cm chain, no ring size needed', 26500, 89000, 3, 'citrine-pendant', .99),
];
export const METALS = [['silver', 'Silver', '925'], ['white', 'White gold', '18K'], ['yellow', 'Yellow gold', '18K'], ['rose', 'Rose gold', '18K']];
/* Does this setting keep this stone safe, and what is the finished piece called? */
export const holds = (p, x) => p.hard < 7 || p.frail ? x.hold >= 3 : p.hard < 8 ? x.hold >= 2 : true;
export const called = (stone, x) => `${stone} ${{ 'set-pendant': 'pendant', 'set-solitaire': 'solitaire', 'set-three': 'with three stones', 'set-lit': 'on a lit band' }[x.id] || `in a ${(x.short || x.name).toLowerCase()}`}`;

/* ---------- the workshop's prices ---------- */
export const JOBS = [
  ['Make a ring fit', 'from LKR\u00a04,500', 'Two days, up or down'], ['Tighten the claws', 'Free', 'While you wait, wherever you bought it'], ['Clean and polish', 'LKR\u00a02,500', 'One day'],
  ['Replace a lost stone', 'from LKR\u00a06,500', 'We match it by eye, in daylight'], ['Restring pearls or beads', 'LKR\u00a03,800', 'Three days, a knot between each pearl'], ['Mend a chain', 'from LKR\u00a03,500', 'Two days'],
  ['Write a valuation', 'LKR\u00a05,000', 'One page, signed, for your insurance'], ['Recut a chipped stone', 'from LKR\u00a012,000', 'A week, at our wheel in Ratnapura'],
];

const garnets = ['garnet-oval', 'garnet-step', 'garnet-round', 'hessonite', 'rhodolite', 'garnet-ring', 'araliya-ring', 'garnet-studs', 'rough-garnet'];
export default {
  id: 'nila', version: 1, name: 'Nila Gems', short: 'Nila', currency: 'LKR',
  codes: { order: 'N', grn: 'GRN', credit: 'CN', adjust: 'ADJ', repair: 'NW', sku: 'NG' },
  counters: { order: 2600, grn: 140, credit: 31, adjust: 58, repair: 910 },
  categories: [{ id: 'stones', name: 'Loose stones', img: 'blue-sapphire' }, { id: 'rings', name: 'Rings', img: 'halo-ring' }, { id: 'earrings', name: 'Earrings', img: 'garnet-studs' }, { id: 'pendants', name: 'Pendants', img: 'full-moon' }, { id: 'bracelets', name: 'Bracelets', img: 'bee-bracelet' }, { id: 'rough', name: 'Pebbles and boxes', img: 'lapis' }, { id: 'settings', name: 'Settings', img: 'solitaire', hidden: true }],
  products: [...stones, ...jewellery, ...settings],
  collections: [
    { id: 'garnet-month', name: 'January is garnet', blurb: 'The birthstone for January, loose and set.', img: 'garnet-ring', ids: garnets },
    { id: 'never-heated', name: 'Never heated', blurb: 'Sapphires and spinels with the colour they were found with.', img: 'sapphire-side', ids: stones.filter(p => p.heat === 'None' && /Sapphire|Spinel/.test(p.brand)).map(p => p.id) },
    { id: 'presents', name: 'Presents under 50,000', blurb: 'Small boxes that open well.', img: 'pearl-leaf', ids: ['crescent', 'full-moon', 'garnet-studs', 'pearl-leaf', 'pink-pear', 'lapis-flower', 'turquoise-bird', 'pearl-bracelet', 'bee-bracelet', 'candy-bracelet', 'loupe', 'white-topaz'] },
    { id: 'the-sea', name: 'The colours of the sea', blurb: 'From the shallows to deep water.', img: 'leaf-ring', ids: ['aquamarine', 'aqua-drops', 'leaf-ring', 'blue-zircon', 'lagoon-ring', 'topaz-heart', 'london-topaz', 'teal-sapphire', 'turquoise-bird', 'sapphire-studs', 'midnight-ring'] },
  ],
  discounts: [
    { id: 'garnet-10', name: 'January garnets, 10% off', kind: 'collection', collection: 'garnet-month', type: 'percent', value: 10, days: 35 },
    { id: 'year-end', name: 'Year-end price', kind: 'product', ids: ['spinel-ring', 'pear-ring', 'halo-studs', 'aqua-drops', 'london-topaz'], type: 'percent', value: 8, days: 20 },
    { id: 'two-moons', name: 'Moon pair', kind: 'bundle', items: [{ id: 'crescent', qty: 1 }, { id: 'full-moon', qty: 1 }], type: 'amount', value: 12000 },
    { id: 'all-blue', name: 'Blue pair', kind: 'bundle', items: [{ id: 'midnight-ring', qty: 1 }, { id: 'sapphire-studs', qty: 1 }], type: 'amount', value: 38000 },
    { id: 'gem-hunter', name: 'Gem hunter’s kit', kind: 'bundle', items: [{ id: 'loupe', qty: 1 }, { id: 'rough-garnet', qty: 1 }, { id: 'amethyst-pebbles', qty: 1 }], type: 'percent', value: 15 },
  ],
  suppliers: ['Elahera Stone Traders', 'Okkampitiya Rough', 'Welo Opal Exports', 'Colombo Casting House', 'Pearl and Thread'],
  firms: ['Lotus Court Hotel', 'Araliya Weddings', 'Harbour House Gifts'],
  users: [{ id: 'u1', name: 'Ishara', role: 'owner', active: true }, { id: 'u2', name: 'Nadeesha', role: 'manager', active: true }, { id: 'u3', name: 'Yohan', role: 'cashier', active: true }, { id: 'u4', name: 'Kavindu', role: 'stock', active: true }],
  /* Jobs that did not come with an order. Every job gets its number by date when the demo is built. */
  repairs: [
    { customer: 'Roshini de Alwis', item: 'Garnet earrings, new hooks', fault: 'One hook is bent and I nearly lost it at a wedding.', step: 0, days: .15, notes: [[.15, 'Booked in']] },
    { customer: 'Tharindi Gunaratne', item: 'Gold ring, two sizes larger', fault: 'It was my mother’s. Please keep the engraving.', step: 3, quote: 6800, days: 3, notes: [[.2, 'On the bench. The engraving stays'], [1.1, 'You approved the price'], [2, 'We can add gold at the back, away from the engraving'], [3, 'Booked in']] },
    { customer: 'Farhan Marikkar', item: 'Sapphire pendant, claws tightened', fault: 'The stone clicks when I shake it.', step: 4, quote: 0, days: 4, notes: [[1.1, 'Ready to collect from Colombo 07, no charge'], [1.6, 'Two claws tightened and the stone cleaned'], [4, 'Booked in']] },
    { customer: 'Sanduni Wickrama', item: 'Pearl necklace, restring', fault: 'The string is grey and one knot is loose.', step: 1, quote: 3800, days: 1, notes: [[.3, 'Counted: 68 pearls, all well'], [1, 'Booked in']] },
  ],
  stores: [
    { name: 'Colombo\u00a007', address: '26 Rosmead Place, Colombo\u00a007', phone: '011 000 0004', hours: [null, ...Array(6).fill([at(10), at(19)])] },
    { name: 'Ratnapura', address: '214 Main Street, Ratnapura', phone: '045 000 0002', hours: [[at(8), at(12)], ...Array(6).fill([at(8), at(17)])] },
  ],
  settings: { freeOver: 25000, feeNear: 650, feeFar: 950, footer: 'Thank you. Bring any piece back once a year and we clean it and check the claws, free.' },
  pace: { web: 2, pos: 3 },

  /* ---------- how a jeweller differs from the other shops ---------- */
  cutouts: true,
  words: {
    cart: 'bag', shelves: ['See every stone', '#/stones'], set: 'Your ring', parts: () => 'Show the stone and the setting', unset: 'Take it out',
    courier: (made, free) => `Insured${free ? ' and free' : ''}, in ${made ? 'about three weeks' : '1 to 3 days'}`, pickup: made => made ? 'Free, in about three weeks' : 'Free, ready in 2 hours', arrives: made => made ? 'in about three weeks, as soon as it leaves the bench' : 'insured, in 1 to 3 days',
    track: 'Track an order or a job on the bench', steps: ['Received', 'Under the loupe', 'Waiting for metal', 'On the bench', 'Ready'], cost: 'Price for the work',
    bench: ['The bench', 'hammer', 'Repairs, new sizes, and rings that were ordered with a stone. Customers follow each job on the tracking page.'], mayBench: 'Update jobs on the bench', collected: 'Collected', begun: 'It is with our setter now.',
    book: 'Book in a job', fault: 'What should we do?', quote: 'Price for the work', costs: 'The work is', ready: ['piece to collect', 'pieces to collect'], used: 'Set in a piece',
    brand: 'Stone or metal', promise: 'Promise', promised: '14 days to change your mind', example: 'Cushion, 10.9 × 10.7 mm', spec: ['Weight', '2.04 carats'], low: cat => cat === 'stones' ? 0 : 2, rows: cat => cat === 'stones' ? [['Weight', '2.04 carats'], ['Size', '8.1 × 6.4 mm'], ['Cut', 'Oval'], ['Colour', 'Blue'], ['Clarity', 'Clean to the eye'], ['Treatment', 'None'], ['Found near', 'Elahera']] : ['rings', 'earrings', 'pendants', 'bracelets'].includes(cat) ? [['Metal', '18K yellow gold'], ['Stone', 'Garnet, 1.2 ct']] : [],
    buy: ['Have a stone set', 'Order it in the shop, and it lands on the bench.', '../#/set'], among: ['in', 'any stone or metal'], dearer: 'For when the price of gold moves, or a supplier sends a new list.',
  },
  /* Who sends what: the number of the supplier in the list above. */
  from: p => p.cat === 'stones' ? (p.brand === 'Opal' ? 2 : 0) : p.cat === 'rough' ? (/box|loupe/i.test(p.name) ? 4 : 1) : p.cat === 'bracelets' || /pearl/i.test(p.name) ? 4 : 3,
  /* About one sale in eight is a stone that goes into a ring or a pendant. `r` is the demo's dice. */
  toMake(r) {
    if (!r.chance(.13)) return null;
    const p = r.pick(stones.filter(p => !p.single)), x = r.pick(settings.filter(x => holds(p, x))), metal = r.pick(METALS), group = 'set', groupName = called(p.gem, x);
    return [{ id: p.id, qty: 1, group, groupName, lead: true }, { id: x.id, qty: 1, group, groupName, extra: metal[0] === 'silver' ? 0 : x.gold, note: `${metal[1]}${x.id === 'set-pendant' ? '' : `, size ${r.pick([...'KLMNOPQ'])}`}` }];
  },
  benchNotes: ['The stone matches its report', 'You approved the drawing, and the metal is being cast', 'The setting is made. The stone goes in next', 'Set, polished and checked twice'],
};
