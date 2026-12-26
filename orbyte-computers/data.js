/* Orbyte Computers: a made-up shop with sample products, prices and people.
   Each category says which three details its rows show; `sub` is New or Used; `fit` is what the PC builder checks. Prices are whole rupees and include VAT. */
const at = (h, m = 0) => h * 60 + m;
const T = 'Used, tested for 24 hours', W6 = '6 months';

/* id, photo, name, line, price, stock, popularity, warranty, specs, description, extras */
const p = (cat, uses) => (id, name, line, price, stock, pop, warranty, specs, desc, more = {}) => ({ id, photo: true, cat, sub: line === T ? 'Used' : 'New', brand: name.split(' ')[0], name, line, price, stock, img: id, uses, warranty, pop, specs, desc, ...more });
const gpu = p('gpu', ['gaming', 'create']), cpu = p('cpu', ['gaming', 'work']), board = p('board', ['gaming', 'work']), ram = p('ram', ['gaming', 'work']), disk = p('storage', ['work', 'create']), psu = p('psu', ['gaming', 'work']), cool = p('cooling', ['gaming']), box = p('case', ['gaming', 'work']), pc = p('pcs', ['gaming', 'create']), lap = p('laptops', ['work', 'study']), mon = p('monitors', ['work', 'gaming']), key = p('keyboards', ['gaming', 'work']), mouse = p('mice', ['gaming', 'work']), aud = p('audio', ['gaming', 'work']), net = p('network', ['work']);

const products = [
  /* ---------- graphics cards ---------- */
  gpu('rtx-5080', 'GeForce RTX 5080 Founders', 'Sealed, two slots thick', 489000, 2, 88, '3 years', [['Memory', '16GB GDDR7'], ['Power', '360W'], ['Supply needed', '950W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI'], ['Length', '304 mm']], 'The top card on the list. 4K gaming and fast renders from something only two slots thick.', { brand: 'NVIDIA', fit: { slot: 'gpu', watts: 360, score: 100 } }),
  gpu('rtx-4070', 'Gigabyte RTX 4070 WindForce', 'Three fans, quiet at full load', 214500, 6, 96, '3 years', [['Memory', '12GB GDDR6X'], ['Power', '200W'], ['Supply needed', '650W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI'], ['Length', '261 mm']], 'The one we sell most for 1440p. It runs cool, and a decent 650W supply is enough.', { fit: { slot: 'gpu', watts: 200, score: 60 } }),
  gpu('rtx-2080s', 'GeForce RTX 2080 Super Founders', T, 98000, 2, 84, W6, [['Memory', '8GB GDDR6'], ['Power', '250W'], ['Supply needed', '650W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI, USB-C'], ['Length', '267 mm']], 'Opened, cleaned and given new paste. Still plays new games at 1440p on high settings.', { brand: 'NVIDIA', fit: { slot: 'gpu', watts: 250, score: 45 } }),
  gpu('rtx-3060ti', 'Gigabyte RTX 3060 Ti Gaming OC', T, 89500, 4, 91, W6, [['Memory', '8GB GDDR6'], ['Power', '200W'], ['Supply needed', '600W or more'], ['Outputs', '2 × DisplayPort, 2 × HDMI'], ['Length', '282 mm']], 'The easy upgrade for a 1080p gaming PC. Comes with photos of the test results.', { fit: { slot: 'gpu', watts: 200, score: 46 } }),
  gpu('rtx-2080', 'GeForce RTX 2080 Founders', T, 82000, 3, 70, W6, [['Memory', '8GB GDDR6'], ['Power', '225W'], ['Supply needed', '650W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI, USB-C'], ['Length', '267 mm']], 'All metal, two fans, very well made. We have a matching pair.', { brand: 'NVIDIA', fit: { slot: 'gpu', watts: 225, score: 40 } }),
  gpu('gtx-1080ti', 'Zotac GTX 1080 Ti AMP Extreme', T, 74500, 2, 73, W6, [['Memory', '11GB GDDR5X'], ['Power', '250W'], ['Supply needed', '650W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI, DVI'], ['Length', '325 mm']], 'Eleven gigabytes and three big fans. Long card, so check your case first.', { fit: { slot: 'gpu', watts: 250, score: 38 } }),
  gpu('gtx-1080', 'GeForce GTX 1080 Founders', T, 49500, 1, 58, W6, [['Memory', '8GB GDDR5X'], ['Power', '180W'], ['Supply needed', '500W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI, DVI'], ['Length', '267 mm']], 'Blows its warm air straight out of the back, which suits small cases.', { brand: 'NVIDIA', fit: { slot: 'gpu', watts: 180, score: 29 } }),
  gpu('gtx-1660s', 'Gigabyte GTX 1660 Super OC', T, 46500, 5, 82, W6, [['Memory', '6GB GDDR6'], ['Power', '125W'], ['Supply needed', '450W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI'], ['Length', '225 mm']], 'Esports at high frame rates without a new power supply.', { fit: { slot: 'gpu', watts: 125, score: 24 } }),
  gpu('gtx-1060', 'Gigabyte GTX 1060 G1 Gaming', T, 28500, 3, 66, '3 months', [['Memory', '6GB GDDR5'], ['Power', '120W'], ['Supply needed', '400W or more'], ['Outputs', '3 × DisplayPort, 1 × HDMI, DVI'], ['Length', '278 mm']], 'The cheapest card here that still runs the games most people play.', { fit: { slot: 'gpu', watts: 120, score: 17 } }),

  /* ---------- processors ---------- */
  cpu('i7-14700kf', 'Intel Core i7-14700KF', 'Up to 5.6 GHz, needs a graphics card', 142000, 4, 86, '3 years', [['Cores', '20'], ['Socket', 'LGA1700'], ['Power', '253W at full load'], ['Graphics', 'None'], ['Threads', '28']], 'Twenty cores for people who render, compile and play on one machine. Give it liquid cooling.', { fit: { slot: 'cpu', socket: 'LGA1700', watts: 253, graphics: false, score: 100 } }),
  cpu('i7-12700', 'Intel Core i7-12700', 'Up to 4.9 GHz, graphics built in', 96500, 5, 80, '3 years', [['Cores', '12'], ['Socket', 'LGA1700'], ['Power', '180W at full load'], ['Graphics', 'UHD 770'], ['Threads', '20']], 'A calm all-rounder. Works without a graphics card, so you can add one later.', { fit: { slot: 'cpu', socket: 'LGA1700', watts: 180, score: 85 } }),
  cpu('i5-12600k', 'Intel Core i5-12600K', 'Up to 4.9 GHz, graphics built in', 72500, 9, 94, '3 years', [['Cores', '10'], ['Socket', 'LGA1700'], ['Power', '150W at full load'], ['Graphics', 'UHD 770'], ['Threads', '16']], 'The best value on this page for gaming. It keeps up with cards twice its price.', { fit: { slot: 'cpu', socket: 'LGA1700', watts: 150, score: 83 } }),
  cpu('i9-10900', 'Intel Core i9-10900', T, 64000, 2, 61, W6, [['Cores', '10'], ['Socket', 'LGA1200'], ['Power', '150W at full load'], ['Graphics', 'UHD 630'], ['Threads', '20']], 'The strongest thing you can drop into an older LGA1200 board.', { fit: { slot: 'cpu', socket: 'LGA1200', watts: 150, score: 72 } }),
  cpu('i7-10700k', 'Intel Core i7-10700K', T, 49500, 3, 68, W6, [['Cores', '8'], ['Socket', 'LGA1200'], ['Power', '125W'], ['Graphics', 'UHD 630'], ['Threads', '16']], 'Eight quick cores, taken from an office that upgraded.', { fit: { slot: 'cpu', socket: 'LGA1200', watts: 125, score: 70 } }),
  cpu('i5-9400', 'Intel Core i5-9400', T, 22500, 6, 64, W6, [['Cores', '6'], ['Socket', 'LGA1151'], ['Power', '65W'], ['Graphics', 'UHD 630'], ['Threads', '6']], 'For office and study PCs. Graphics are built in, so there is one part less to buy.', { fit: { slot: 'cpu', socket: 'LGA1151', watts: 65, score: 46 } }),
  cpu('i5-9400f', 'Intel Core i5-9400F', T, 18500, 4, 57, W6, [['Cores', '6'], ['Socket', 'LGA1151'], ['Power', '65W'], ['Graphics', 'None'], ['Threads', '6']], 'The same chip without graphics, for a little less. You will need a graphics card.', { fit: { slot: 'cpu', socket: 'LGA1151', watts: 65, graphics: false, score: 46 } }),
  cpu('ryzen-3600', 'AMD Ryzen 5 3600', T, 18900, 7, 89, W6, [['Cores', '6'], ['Socket', 'AM4'], ['Power', '65W'], ['Graphics', 'None'], ['Threads', '12']], 'Six cores, twelve threads, and it fits the cheapest boards we sell.', { fit: { slot: 'cpu', socket: 'AM4', watts: 65, graphics: false, score: 54 } }),

  /* ---------- motherboards ---------- */
  board('z690-aero', 'Gigabyte Z690 Aero G', 'White, four fast SSD slots', 94000, 5, 78, '3 years', [['Socket', 'LGA1700'], ['Memory', 'DDR5'], ['Size', 'ATX'], ['SSD slots', '4 × M.2'], ['Network', '2.5 Gb, Wi-Fi 6E']], 'For 12th to 14th generation Intel chips. We update the software on it before you collect.', { fit: { slot: 'board', socket: 'LGA1700', mem: 'DDR5' } }),
  board('tuf-z590', 'ASUS TUF Gaming Z590-Plus', 'For 10th and 11th generation Intel', 58500, 3, 60, '3 years', [['Socket', 'LGA1200'], ['Memory', 'DDR4'], ['Size', 'ATX'], ['SSD slots', '3 × M.2'], ['Network', '2.5 Gb']], 'Solid power stages and plenty of metal. Keep your DDR4 memory.', { fit: { slot: 'board', socket: 'LGA1200', mem: 'DDR4' } }),
  board('proart-z490', 'ASUS ProArt Z490-Creator 10G', 'Ten-gigabit network card in the box', 69000, 1, 44, '3 years', [['Socket', 'LGA1200'], ['Memory', 'DDR4'], ['Size', 'ATX'], ['SSD slots', '2 × M.2'], ['Network', '2.5 Gb and 10 Gb']], 'Made for editors who move big files. Thunderbolt 3 on the back.', { fit: { slot: 'board', socket: 'LGA1200', mem: 'DDR4' } }),
  board('prime-z490', 'ASUS Prime Z490-A', T, 38500, 2, 52, W6, [['Socket', 'LGA1200'], ['Memory', 'DDR4'], ['Size', 'ATX'], ['SSD slots', '2 × M.2'], ['Network', '2.5 Gb']], 'White and silver, in very good condition. Pairs well with the i7-10700K.', { fit: { slot: 'board', socket: 'LGA1200', mem: 'DDR4' } }),
  board('rog-x570', 'ASUS ROG Strix X570-E Gaming', 'For any Ryzen on AM4', 84000, 2, 63, '3 years', [['Socket', 'AM4'], ['Memory', 'DDR4'], ['Size', 'ATX'], ['SSD slots', '2 × M.2'], ['Network', '2.5 Gb, Wi-Fi 6']], 'A big, cool-running AM4 board that will take a faster Ryzen later.', { fit: { slot: 'board', socket: 'AM4', mem: 'DDR4' } }),
  board('b450m', 'MSI B450M Pro-VDH Max', 'Small board, four memory slots', 28500, 11, 90, '3 years', [['Socket', 'AM4'], ['Memory', 'DDR4'], ['Size', 'Micro ATX'], ['SSD slots', '1 × M.2'], ['Network', '1 Gb']], 'The board under most of the budget PCs we build. Simple, and it just works.', { fit: { slot: 'board', socket: 'AM4', mem: 'DDR4' } }),
  board('tuf-z370', 'ASUS TUF Z370-Plus Gaming', T, 24500, 3, 48, W6, [['Socket', 'LGA1151'], ['Memory', 'DDR4'], ['Size', 'ATX'], ['SSD slots', '2 × M.2'], ['Network', '1 Gb']], 'Updated for 9th generation Intel chips, so the i5-9400 starts first time.', { fit: { slot: 'board', socket: 'LGA1151', mem: 'DDR4' } }),

  /* ---------- memory ---------- */
  ram('tforce-delta', 'T-Force Delta RGB 32GB', 'Two 16GB sticks, 6000 MT/s', 62000, 8, 85, 'Lifetime', [['Size', '32GB'], ['Type', 'DDR5'], ['Speed', '6000 MT/s'], ['Sticks', '2 × 16GB']], 'Fast, and the light runs along the whole top edge.', { fit: { slot: 'ram', mem: 'DDR5' } }),
  ram('netac-shadow', 'Netac RGB 32GB kit', 'Two 16GB sticks, 6200 MT/s', 54500, 6, 77, '3 years', [['Size', '32GB'], ['Type', 'DDR5'], ['Speed', '6200 MT/s'], ['Sticks', '2 × 16GB']], 'The same size as the big brands for less. Silver, with a light bar.', { fit: { slot: 'ram', mem: 'DDR5' } }),
  ram('trident-z', 'G.Skill Trident Z RGB 16GB', 'Two 8GB sticks, 3200 MT/s', 24500, 12, 83, 'Lifetime', [['Size', '16GB'], ['Type', 'DDR4'], ['Speed', '3200 MT/s'], ['Sticks', '2 × 8GB']], 'A good match for any DDR4 board here.', { fit: { slot: 'ram', mem: 'DDR4' } }),
  ram('sp-ddr4', 'Silicon Power 8GB', 'One stick, 3200 MT/s', 9800, 21, 74, 'Lifetime', [['Size', '8GB'], ['Type', 'DDR4'], ['Speed', '3200 MT/s'], ['Sticks', '1 × 8GB']], 'Add one to an old office PC and it stops freezing.', { brand: 'Silicon Power', fit: { slot: 'ram', mem: 'DDR4' } }),
  ram('ripjaws-sodimm', 'G.Skill Ripjaws 16GB for laptops', 'One stick, 5600 MT/s', 27500, 7, 59, 'Lifetime', [['Size', '16GB'], ['Type', 'DDR5 laptop'], ['Speed', '5600 MT/s'], ['Sticks', '1 × 16GB']], 'Bring the laptop and we fit it while you wait.', { uses: ['work', 'study'] }),
  ram('sodimm-ddr3', 'Laptop memory 4GB', T, 2400, 18, 41, '1 month', [['Size', '4GB'], ['Type', 'DDR3 laptop'], ['Speed', '1600 MT/s'], ['Sticks', '1 × 4GB']], 'For keeping an old laptop alive a bit longer.', { brand: 'Other', uses: ['work', 'study'] }),

  /* ---------- storage ---------- */
  disk('samsung-980pro', 'Samsung 980 Pro 1TB', 'M.2 drive for boards and PS5', 38500, 14, 92, '5 years', [['Size', '1TB'], ['Speed', '7,000 MB/s'], ['Type', 'NVMe, M.2 2280']], 'Quick enough that you stop noticing loading screens.', { fit: { slot: 'ssd' } }),
  disk('lexar-nm790', 'Lexar NM790 2TB', 'M.2 drive, runs cool', 56000, 6, 76, '5 years', [['Size', '2TB'], ['Speed', '7,400 MB/s'], ['Type', 'NVMe, M.2 2280']], 'Two terabytes of fast space, enough for a real games library.', { fit: { slot: 'ssd' } }),
  disk('samsung-870evo', 'Samsung 870 EVO 500GB', '2.5-inch, fits any old laptop', 24900, 10, 81, '5 years', [['Size', '500GB'], ['Speed', '560 MB/s'], ['Type', 'SATA, 2.5-inch']], 'The cheapest way to make a slow computer feel new. We move your files across.', { fit: { slot: 'ssd' } }),
  disk('wd-blue', 'WD Blue 4TB hard drive', '3.5-inch, for backups and video', 36500, 5, 55, '2 years', [['Size', '4TB'], ['Speed', '180 MB/s'], ['Type', 'SATA, 3.5-inch']], 'Big and slow, which is exactly right for backups. The dock in the photo is sold separately.', { brand: 'WD' }),
  disk('sandisk-extreme', 'SanDisk Extreme 1TB portable', 'Takes drops and rain', 39900, 9, 79, '5 years', [['Size', '1TB'], ['Speed', '1,050 MB/s'], ['Type', 'USB-C']], 'Clip it to a bag and edit straight from it.'),
  disk('samsung-t5', 'Samsung T5 1TB portable', 'Last of the stock', 32500, 2, 60, '3 years', [['Size', '1TB'], ['Speed', '540 MB/s'], ['Type', 'USB-C']], 'About the size of a bank card, and all metal.'),
  disk('lacie-rugged', 'LaCie Rugged 2TB', 'The orange one, for film sets', 44500, 4, 50, '2 years', [['Size', '2TB'], ['Speed', '130 MB/s'], ['Type', 'USB-C']], 'A rubber bumper around a metal case. Made to be dropped.'),
  disk('seagate-portable', 'Seagate portable 2TB', 'Plain, light, no plug needed', 28500, 13, 71, '2 years', [['Size', '2TB'], ['Speed', '120 MB/s'], ['Type', 'USB 3']], 'Photos, films and coursework in one pocket.'),

  /* ---------- power supplies ---------- */
  psu('chieftec-1050', 'Chieftec Polaris 1050W', 'For the biggest graphics cards', 68500, 3, 58, '5 years', [['Power', '1050W'], ['Rating', '80+ Gold'], ['Cables', 'All detachable']], 'Has the new 16-pin cable, so there is no adapter hanging off your card.', { fit: { slot: 'psu', power: 1050 } }),
  psu('gigabyte-750', 'Gigabyte UD750GM 750W', 'Short body, easy to fit', 34500, 8, 83, '5 years', [['Power', '750W'], ['Rating', '80+ Gold'], ['Cables', 'All detachable']], 'Our usual choice for 1440p builds.', { fit: { slot: 'psu', power: 750 } }),
  psu('ack-750', '1stPlayer ACK Gold 750W', 'Japanese capacitors, quiet fan', 36000, 4, 64, '5 years', [['Power', '750W'], ['Rating', '80+ Gold'], ['Cables', 'All detachable']], 'The fan stays off until the PC is working hard.', { fit: { slot: 'psu', power: 750 } }),
  psu('deepcool-650', 'DeepCool PK650D 650W', 'Honest and cheap', 17500, 16, 87, '5 years', [['Power', '650W'], ['Rating', '80+ Bronze'], ['Cables', 'Fixed']], 'Never save money on a no-name supply. This is the least we would fit.', { fit: { slot: 'psu', power: 650 } }),

  /* ---------- cooling ---------- */
  cool('valkyrie-v360', 'Valkyrie V360 liquid cooler', 'Metal pump cover, three fans', 62000, 3, 72, '5 years', [['Type', 'Liquid'], ['Size', '360 mm'], ['Cools', 'Up to 300W'], ['Sockets', 'LGA1700, LGA1200, AM4, AM5']], 'Keeps an i7-14700KF calm in a warm Colombo room.', { fit: { slot: 'cooler', cools: 300 } }),
  cool('valkyrie-e360', 'Valkyrie E360 liquid cooler', 'White blades, three fans', 44500, 5, 65, '5 years', [['Type', 'Liquid'], ['Size', '360 mm'], ['Cools', 'Up to 270W'], ['Sockets', 'LGA1700, LGA1200, AM4, AM5']], 'The value pick among the big coolers.', { fit: { slot: 'cooler', cools: 270 } }),
  cool('idcooling-360', 'ID-Cooling 360 liquid cooler', 'All black, no lights', 39500, 4, 62, '3 years', [['Type', 'Liquid'], ['Size', '360 mm'], ['Cools', 'Up to 260W'], ['Sockets', 'LGA1700, LGA1200, AM4, AM5']], 'For people who want it cold and do not want a light show.', { fit: { slot: 'cooler', cools: 260 } }),
  cool('pentawave-tower', 'PentaWave tower cooler', 'One light-up fan, four heat pipes', 9500, 15, 86, '2 years', [['Type', 'Air'], ['Size', '155 mm tall'], ['Cools', 'Up to 160W'], ['Sockets', 'LGA1700, LGA1200, LGA1151, AM4']], 'Drops most processors by 15 degrees against the fan in the box.', { fit: { slot: 'cooler', cools: 160 } }),
  cool('arctic-p12', 'Arctic P12 Pro, pack of three', 'Case fans, quiet', 9800, 9, 70, '6 years', [['Type', 'Case fans'], ['Size', '3 × 120 mm'], ['Speed', '600 to 3,000 rpm']], 'Two in the front, one in the back, and the whole PC runs cooler.'),
  cool('fluctus-140', 'Endorfy Fluctus 140', 'Case fan with notched blades', 5900, 11, 46, '6 years', [['Type', 'Case fan'], ['Size', '140 mm'], ['Speed', '250 to 1,800 rpm']], 'The notches are there to cut the hum.'),
  cool('pentawave-fan', 'PentaWave light-up fan', 'Case fan, runs from the board', 3400, 24, 63, '1 year', [['Type', 'Case fan'], ['Size', '120 mm'], ['Speed', '800 to 1,800 rpm']], 'One fan, sixteen million colours.'),
  cool('thermal-paste', 'Thermal paste', 'Enough for three processors', 1200, 40, 75, 'None', [['Type', 'Paste'], ['Size', '3 g syringe']], 'Change it every couple of years. Ask and we will do it for you.', { brand: 'Other' }),

  /* ---------- cases ---------- */
  box('tower-glass', 'Airflow tower, glass side', 'Mesh front, one fan fitted', 24500, 7, 80, '1 year', [['Fits', 'ATX'], ['Fans', '1 fitted'], ['Card length', 'Up to 360 mm'], ['Coolers', 'Up to 360 mm in front']], 'The mesh front makes more difference than any extra fan.', { brand: 'Other', fit: { slot: 'case' } }),
  box('tower-white', 'White tower, glass side', 'Three fans already fitted', 38500, 3, 69, '1 year', [['Fits', 'ATX'], ['Fans', '3 fitted'], ['Card length', 'Up to 400 mm'], ['Coolers', 'Up to 360 mm on top']], 'White inside as well as out, with the cables hidden behind.', { brand: 'Other', fit: { slot: 'case' } }),
  box('tower-black', 'Black tower with power cover', 'Plain, roomy, easy to build in', 14500, 10, 73, '1 year', [['Fits', 'ATX'], ['Fans', 'None fitted'], ['Card length', 'Up to 340 mm'], ['Coolers', 'Up to 240 mm in front']], 'A good quiet home for an office PC.', { brand: 'Other', fit: { slot: 'case' } }),
  box('geometric-5', 'Geometric Future Model 5', 'Wood trim, very good airflow', 52000, 2, 54, '2 years', [['Fits', 'ATX'], ['Fans', '4 fitted'], ['Card length', 'Up to 410 mm'], ['Coolers', 'Up to 360 mm on top']], 'The one people ask about when they see it in the shop.', { brand: 'Geometric Future', fit: { slot: 'case' } }),

  /* ---------- built PCs ---------- */
  pc('orbit-4k', 'Orbit 4K', 'Screen on the cooler, built to order', 1085000, 1, 67, '3 years', [['Processor', 'i7-14700KF'], ['Graphics', 'RTX 5080'], ['Memory', '32GB'], ['Storage', '2TB NVMe'], ['Power supply', '1050W Gold']], 'Everything from the top of the list in one case, tested for a day and a night.', { brand: 'Orbyte', toOrder: true }),
  pc('orbit-1440', 'Orbit 1440', 'Open case, purple fans', 562000, 2, 87, '3 years', [['Processor', 'i5-12600K'], ['Graphics', 'RTX 4070'], ['Memory', '32GB'], ['Storage', '1TB NVMe'], ['Power supply', '750W Gold']], 'The build we would buy ourselves. New games at 1440p, high settings.', { brand: 'Orbyte' }),
  pc('orbit-studio', 'Orbit Studio', 'White liquid cooling, big glass side', 389000, 1, 56, '1 year', [['Processor', 'i9-10900'], ['Graphics', 'RTX 2080 Super'], ['Memory', '32GB'], ['Storage', '2TB NVMe'], ['Power supply', '750W Gold']], 'Part new, part used, all tested. For editing video without spending a fortune.', { brand: 'Orbyte', sub: 'Used' }),
  pc('orbit-1080', 'Orbit 1080', 'Ready to take home', 268000, 3, 93, '2 years', [['Processor', 'Ryzen 5 3600'], ['Graphics', 'RTX 3060 Ti'], ['Memory', '16GB'], ['Storage', '1TB NVMe'], ['Power supply', '650W Bronze']], 'Plays everything at 1080p. Used processor and card, new everything else.', { brand: 'Orbyte', sub: 'Used' }),

  /* ---------- laptops ---------- */
  lap('matebook-14', 'Huawei MateBook 14', 'OLED touch screen, 1.3 kg', 342000, 3, 74, '2 years', [['Processor', 'Core Ultra 5'], ['Memory', '16GB'], ['Screen', '14.2" OLED'], ['Storage', '1TB SSD'], ['Weight', '1.31 kg']], 'A tall, bright screen and a keyboard that is good to write on.'),
  lap('matebook-d16', 'Huawei MateBook D 16', 'Big screen, number keys', 238000, 5, 82, '2 years', [['Processor', 'Core i5-12450H'], ['Memory', '16GB'], ['Screen', '16" IPS'], ['Storage', '512GB SSD'], ['Weight', '1.68 kg']], 'For spreadsheets and lecture notes side by side. The phone is not included.'),
  lap('predator', 'Acer Predator Helios 300', 'RTX 3060, 165 Hz', 395000, 2, 78, '2 years', [['Processor', 'Core i7-12700H'], ['Memory', '16GB'], ['Screen', '15.6" 165 Hz'], ['Graphics', 'RTX 3060, 6GB'], ['Weight', '2.5 kg']], 'A gaming laptop that does not cook your hands. Room for a second SSD.', { uses: ['gaming', 'create'] }),
  lap('hp-x360', 'HP Pavilion x360 14', T, 112000, 4, 72, W6, [['Processor', 'Core i5-1135G7'], ['Memory', '8GB'], ['Screen', '14" touch'], ['Storage', '512GB SSD'], ['Weight', '1.52 kg']], 'Folds flat into a tablet. New battery fitted by us.'),

  /* ---------- monitors ---------- */
  mon('lg-34', 'LG 34-inch ultrawide', 'USB-C, one cable for a laptop', 189000, 3, 76, '3 years', [['Size', '34"'], ['Refresh', '60 Hz'], ['Panel', 'IPS'], ['Resolution', '3440 × 1440']], 'Two windows side by side with no gap down the middle.', { uses: ['work', 'create'] }),
  mon('uw-34', 'Curved 34-inch ultrawide', 'For racing games and long timelines', 164000, 4, 70, '3 years', [['Size', '34"'], ['Refresh', '144 Hz'], ['Panel', 'VA, curved'], ['Resolution', '3440 × 1440']], 'Deep blacks and a gentle curve. Comes with the stand.', { brand: 'Other' }),
  mon('edit-27', '27-inch monitor for editing', 'Colours checked before it ships', 98500, 5, 66, '3 years', [['Size', '27"'], ['Refresh', '60 Hz'], ['Panel', 'IPS'], ['Resolution', '3840 × 2160']], 'Sharp 4K for photos and video. We check the colours in the shop.', { brand: 'LG', uses: ['create', 'work'] }),
  mon('play-24', '24-inch gaming monitor', 'Fast and cheap', 46500, 9, 88, '3 years', [['Size', '24"'], ['Refresh', '165 Hz'], ['Panel', 'IPS'], ['Resolution', '1920 × 1080']], 'The right partner for a GTX 1660 Super or an RTX 3060 Ti.', { brand: 'Other' }),

  /* ---------- keyboards ---------- */
  key('apex-tkl', 'SteelSeries Apex Pro TKL', 'Set how deep each key presses', 72000, 2, 68, '2 years', [['Layout', 'No number pad'], ['Switches', 'Adjustable'], ['Connection', 'Wired'], ['Wrist rest', 'Magnetic, included']], 'Light keys for games, heavier ones for typing, on the same board.'),
  key('keychron-k6', 'Keychron K6', 'Works with three devices', 28500, 6, 84, '1 year', [['Layout', '65%'], ['Switches', 'Brown'], ['Connection', 'Bluetooth, USB-C'], ['Battery', 'Up to 72 hours']], 'Small, solid and happy with Windows, Mac or a phone.', { uses: ['work', 'study'] }),
  key('retro-65', 'Retro 65 keyboard', 'Grey and orange keys', 24500, 4, 71, '1 year', [['Layout', '65%'], ['Switches', 'Red'], ['Connection', 'USB-C'], ['Keycaps', 'Thick plastic, will not fade']], 'Looks like 1984, types like now. Switches pull out by hand.', { brand: 'Other' }),
  key('redragon-k617', 'Redragon K617 Fizz', 'Tiny and cheap', 9900, 17, 90, '1 year', [['Layout', '60%'], ['Switches', 'Red'], ['Connection', 'Wired'], ['Lights', 'Every key']], 'Your first mechanical keyboard. Leaves plenty of room for the mouse.'),
  key('rgb-board', 'Light-up keyboard, full size', 'With number pad', 5900, 22, 77, '1 year', [['Layout', 'Full size'], ['Switches', 'Membrane'], ['Connection', 'Wired'], ['Lights', 'Behind the keys']], 'Quiet keys and a lot of light for very little money.', { brand: 'Other' }),

  /* ---------- mice ---------- */
  mouse('g-pro-superlight', 'Logitech G Pro X Superlight', 'What the professionals use', 46500, 4, 89, '2 years', [['Weight', '63 g'], ['Sensor', '25,600 DPI'], ['Connection', 'Wireless'], ['Battery', 'Up to 70 hours']], 'So light you forget it is there.'),
  mouse('mouse-26k', 'White wireless gaming mouse', 'Charges over USB-C', 18500, 8, 74, '1 year', [['Weight', '59 g'], ['Sensor', '26,000 DPI'], ['Connection', 'Wireless'], ['Battery', 'Up to 80 hours']], 'Most of the feel of the expensive one for less than half.', { brand: 'Other' }),
  mouse('mx-master', 'Logitech MX Master 3S', 'Scrolls a thousand lines a second', 36500, 5, 81, '1 year', [['Weight', '141 g'], ['Sensor', '8,000 DPI'], ['Connection', 'Bluetooth'], ['Battery', 'Up to 70 days']], 'For long days in spreadsheets and timelines.', { uses: ['work', 'create'] }),
  mouse('logi-lift', 'Logitech Lift', 'Upright, for sore wrists', 24900, 6, 67, '1 year', [['Weight', '125 g'], ['Sensor', '4,000 DPI'], ['Connection', 'Bluetooth'], ['Battery', 'Up to 2 years']], 'Your hand rests on its side, the way it wants to.', { uses: ['work', 'study'] }),
  mouse('rival-3', 'SteelSeries Rival 3', 'Lights along the base', 11500, 10, 79, '2 years', [['Weight', '77 g'], ['Sensor', '8,500 DPI'], ['Connection', 'Wired'], ['Buttons', '6']], 'Built to survive sixty million clicks.'),
  mouse('logi-pebble', 'Logitech Pebble', 'Flat, silent clicks', 6900, 14, 73, '1 year', [['Weight', '100 g'], ['Sensor', '1,000 DPI'], ['Connection', 'Bluetooth'], ['Battery', 'Up to 18 months']], 'Slips into a laptop sleeve and never wakes anyone.', { uses: ['work', 'study'] }),
  mouse('rapoo-m20', 'Rapoo M20', 'Plugs in and works', 3400, 26, 69, '1 year', [['Weight', '70 g'], ['Sensor', '1,000 DPI'], ['Connection', 'Wireless'], ['Battery', 'Up to 12 months']], 'White, simple, and easy to find on a messy desk.', { uses: ['work', 'study'] }),
  mouse('rgb-mouse', 'Seven-colour gaming mouse', 'Heavy cable, light price', 2900, 19, 62, '6 months', [['Weight', '95 g'], ['Sensor', '3,200 DPI'], ['Connection', 'Wired'], ['Buttons', '6']], 'For a younger brother or sister who keeps borrowing yours.', { brand: 'Other' }),
  mouse('acer-mouse', 'Acer wired mouse', 'For offices, sold in any number', 1900, 48, 65, '1 year', [['Weight', '80 g'], ['Sensor', '1,000 DPI'], ['Connection', 'Wired'], ['Buttons', '3']], 'Ask for a price on ten or more.', { uses: ['work', 'study'] }),

  /* ---------- audio and webcams ---------- */
  aud('g-pro-headset', 'Logitech G Pro X headset', 'Clear microphone, memory foam', 42500, 4, 77, '2 years', [['Type', 'Over-ear'], ['Mic', 'Detachable'], ['Connection', 'USB or 3.5 mm'], ['Weight', '320 g']], 'You will hear footsteps, and they will hear you.'),
  aud('astro-a10', 'Astro A10 headset', 'Bends without breaking', 19500, 6, 75, '2 years', [['Type', 'Over-ear'], ['Mic', 'Flips up to mute'], ['Connection', '3.5 mm'], ['Weight', '246 g']], 'For PC, Xbox and PlayStation. Survives being sat on.'),
  aud('superlux-681', 'Superlux HD681 headphones', 'Sounds three times the price', 9800, 7, 64, '1 year', [['Type', 'Semi-open'], ['Mic', 'None'], ['Connection', '3.5 mm'], ['Weight', '295 g']], 'A studio favourite for beginners. Sound leaks a little, so not for the bus.', { uses: ['create'] }),
  aud('jbl-red', 'JBL Live 460NC, red', 'Blocks out traffic', 29500, 3, 68, '1 year', [['Type', 'On-ear'], ['Mic', 'Built in'], ['Connection', 'Bluetooth'], ['Battery', 'Up to 50 hours']], 'Fifty hours from one charge, and hard to lose in this colour.', { uses: ['study', 'work'] }),
  aud('usb-headset', 'Office headset', 'For calls, all day', 4800, 25, 70, '1 year', [['Type', 'On-ear'], ['Mic', 'On an arm'], ['Connection', '3.5 mm'], ['Weight', '80 g']], 'Light foam pads and a microphone that points at your mouth. Prices for teams on request.', { brand: 'Other', uses: ['work'] }),
  aud('streamcam', 'Logitech StreamCam', 'Full HD, 60 frames a second', 38500, 3, 58, '1 year', [['Type', 'Webcam'], ['Mic', 'Built in, two'], ['Connection', 'USB-C'], ['Stands', 'Clip and tripod mount']], 'Turns on its side for phone-shaped video.', { uses: ['create', 'work'] }),

  /* ---------- network ---------- */
  net('mi-router', 'Xiaomi Mi Router 4', 'Four aerials, set up from a phone', 11500, 12, 80, '1 year', [['Speed', '1,200 Mbps'], ['Ports', '2 × LAN'], ['Bands', '2.4 and 5 GHz']], 'Reaches the back bedroom in most houses.'),
  net('switch-24', '24-port network switch', 'Fits a rack or a shelf', 34500, 3, 49, '3 years', [['Speed', '1 Gbps'], ['Ports', '24'], ['Cooling', 'No fan, silent']], 'For offices, schools and very serious LAN parties.', { brand: 'Other' }),
  net('patch-cables', 'Cat6 network cable, 5 m', 'Moulded ends', 1400, 60, 61, '1 year', [['Speed', '1 Gbps'], ['Ports', '1 cable'], ['Length', '5 m']], 'We also cut longer ones while you wait.', { brand: 'Other' }),
  net('mi-camera', 'Xiaomi 360 home camera', 'Turns to follow movement', 13900, 9, 78, '1 year', [['Speed', '2K video'], ['Ports', 'microSD'], ['Night vision', 'Yes']], 'See who is at home from your phone. No monthly fee.'),
  net('mini-fanless', 'Fanless mini PC', 'Two network ports, no moving parts', 118000, 2, 45, '2 years', [['Speed', '2 × 1 Gbps'], ['Ports', '4 × USB 3, HDMI'], ['Memory', '8GB, 128GB SSD']], 'For a firewall, a menu screen or a till that has to stay on.', { brand: 'Other' }),

  /* ---------- services ---------- */
  { id: 'assembly', cat: 'pcs', name: 'Assembly and 24-hour test', line: '', price: 5000, cost: 0, stock: 0, service: true, img: '', uses: [], pop: 0 },
  { id: 'windows-11', cat: 'pcs', name: 'Windows 11 Home, installed', line: '', price: 38000, stock: 0, service: true, img: '', uses: [], pop: 0 },
];

export default {
  id: 'orbyte', version: 1, name: 'Orbyte Computers', short: 'Orbyte', currency: 'LKR',
  codes: { order: 'O', grn: 'GRN', credit: 'CN', adjust: 'ADJ', repair: 'ORB', sku: 'OB' },
  counters: { order: 5400, grn: 180, credit: 52, adjust: 96, repair: 2043 },
  categories: [
    { id: 'gpu', name: 'Graphics cards', short: 'Graphics', cols: ['Memory', 'Power', 'Warranty'], img: 'rtx-2080s' }, { id: 'cpu', name: 'Processors', short: 'Processors', cols: ['Cores', 'Socket', 'Warranty'], img: 'i5-12600k' },
    { id: 'board', name: 'Motherboards', short: 'Boards', cols: ['Socket', 'Memory', 'Size'], img: 'proart-z490' }, { id: 'ram', name: 'Memory', short: 'Memory', cols: ['Size', 'Type', 'Warranty'], img: 'tforce-delta' },
    { id: 'storage', name: 'Storage', short: 'Storage', cols: ['Size', 'Speed', 'Warranty'], img: 'samsung-980pro' }, { id: 'psu', name: 'Power supplies', short: 'Power', cols: ['Power', 'Rating', 'Warranty'], img: 'gigabyte-750' },
    { id: 'cooling', name: 'Cooling', short: 'Cooling', cols: ['Type', 'Size', 'Warranty'], img: 'valkyrie-v360' }, { id: 'case', name: 'Cases', short: 'Cases', cols: ['Fits', 'Fans', 'Warranty'], img: 'tower-glass' },
    { id: 'pcs', name: 'Built PCs', short: 'PCs', cols: ['Processor', 'Graphics', 'Memory'], img: 'orbit-1440' }, { id: 'laptops', name: 'Laptops', short: 'Laptops', cols: ['Processor', 'Memory', 'Screen'], img: 'matebook-d16' },
    { id: 'monitors', name: 'Monitors', short: 'Monitors', cols: ['Size', 'Refresh', 'Panel'], img: 'lg-34' }, { id: 'keyboards', name: 'Keyboards', short: 'Keyboards', cols: ['Layout', 'Switches', 'Connection'], img: 'retro-65' },
    { id: 'mice', name: 'Mice', short: 'Mice', cols: ['Weight', 'Sensor', 'Connection'], img: 'g-pro-superlight' }, { id: 'audio', name: 'Headsets and webcams', short: 'Audio', cols: ['Type', 'Mic', 'Connection'], img: 'g-pro-headset' },
    { id: 'network', name: 'Network and cameras', short: 'Network', cols: ['Speed', 'Ports', 'Warranty'], img: 'mi-router' },
  ],
  products,
  collections: [
    { id: 'school', name: 'For school and campus', blurb: 'Light, simple things that last a full term.', img: 'matebook-d16', ids: ['matebook-d16', 'hp-x360', 'logi-pebble', 'keychron-k6', 'seagate-portable', 'usb-headset'] },
    { id: 'old-pc', name: 'Make an old PC quick again', blurb: 'The parts that change the most for the least money.', img: 'samsung-870evo', ids: ['samsung-870evo', 'sp-ddr4', 'gtx-1060', 'thermal-paste', 'deepcool-650', 'arctic-p12'] },
    { id: 'no-lights', name: 'No lights, no noise', blurb: 'Plain black parts for people who want to forget the PC is there.', img: 'arctic-p12', ids: ['idcooling-360', 'tower-black', 'arctic-p12', 'fluctus-140', 'ack-750', 'i7-12700'] },
  ],
  discounts: [
    { id: 'week', name: 'This week', kind: 'product', ids: ['rtx-4070', 'samsung-980pro', 'g-pro-superlight', 'lg-34', 'ack-750', 'matebook-14'], type: 'percent', value: 8, days: 6 },
    { id: 'used-cards', name: 'Used cards clear-out', kind: 'product', ids: ['rtx-2080', 'gtx-1080', 'gtx-1080ti'], type: 'amount', value: 6000, days: 9 },
    { id: 'school-5', name: 'School and campus, 5% off', kind: 'collection', collection: 'school', type: 'percent', value: 5, days: 21 },
    { id: 'combo-1700', name: 'Intel starter combo', kind: 'bundle', items: [{ id: 'i5-12600k', qty: 1 }, { id: 'z690-aero', qty: 1 }, { id: 'netac-shadow', qty: 1 }], type: 'amount', value: 16000 },
    { id: 'combo-am4', name: 'AM4 budget combo', kind: 'bundle', items: [{ id: 'ryzen-3600', qty: 1 }, { id: 'b450m', qty: 1 }, { id: 'trident-z', qty: 1 }], type: 'price', value: 63900 },
    { id: 'combo-desk', name: 'Gaming desk combo', kind: 'bundle', items: [{ id: 'redragon-k617', qty: 1 }, { id: 'rival-3', qty: 1 }, { id: 'astro-a10', qty: 1 }], type: 'percent', value: 12 },
    { id: 'combo-cool', name: 'Cool tower combo', kind: 'bundle', items: [{ id: 'tower-glass', qty: 1 }, { id: 'pentawave-tower', qty: 1 }, { id: 'arctic-p12', qty: 1 }], type: 'amount', value: 5800 },
  ],
  suppliers: ['Galle Face Imports', 'Unity Component Traders', 'Lanka Silicon', 'Harbour Tech Supply', 'Trade-ins at the counter'],
  users: [{ id: 'u1', name: 'Tharindu', role: 'owner', active: true }, { id: 'u2', name: 'Fathima', role: 'manager', active: true }, { id: 'u3', name: 'Nuwan', role: 'cashier', active: true }, { id: 'u4', name: 'Pradeep', role: 'stock', active: true }],
  repairs: [
    { no: 'ORB-2041', customer: 'Ashan Peiris', item: 'Laptop, cracked screen', fault: 'Fell off a desk. Lines down the right side.', step: 3, quote: 26500, days: 2, notes: [[.1, 'The new panel arrived this morning and is being fitted'], [1.1, 'Price agreed by phone'], [2, 'Booked in']] },
    { no: 'ORB-1988', customer: 'Dilini Rathnayake', item: 'Desktop PC, no picture', fault: 'Fans spin but the screen stays black.', step: 4, quote: 8500, days: 8, notes: [[5.2, 'Fixed and ready to collect. Please bring your receipt.'], [6.4, 'One memory stick has failed. Swapped and tested.'], [8, 'Booked in']] },
    { no: 'ORB-2043', customer: 'Imran Nazeer', item: 'Gaming PC, switches off in games', fault: 'Turns off after ten minutes, every time.', step: 1, quote: 0, days: 1, notes: [[.3, 'It overheats. We have sent a price for a new cooler.'], [1, 'Booked in']] },
    { no: 'ORB-2040', customer: 'Kavindi Silva', item: 'Hard drive, not found', fault: 'Three years of photos on it.', step: 2, quote: 18000, days: 2.3, notes: [[.4, 'Most files are readable. Copying them to a new drive now.'], [2.3, 'Booked in']] },
  ],
  stores: [{ name: 'Colombo 03', address: '214 Galle Road, Kollupitiya', phone: '011 000 0003', hours: [[at(10), at(14)], ...Array(6).fill([at(9, 30), at(19)])] }],
  settings: { freeOver: 75000 },
  pace: { web: 3, pos: 7 },
};
