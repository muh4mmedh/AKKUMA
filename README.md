# AKKUMA
## Sites (GitHub Pages)

The root `index.html` links to every site. Each site lives in its own folder:

| Folder | Site | Back office |
|---|---|---|
| `thoobahs-bridal/` | Thoobah's Bridal Beauty | |
| `arcfield-computers/` | Arcfield Computers, computer shop concept | `arcfield-computers/manage/` |
| `lumora-computers/` | Lumora Computers, computer shop concept | `lumora-computers/manage/` |
| `orbyte-computers/` | Orbyte Computers, computer shop concept | `orbyte-computers/manage/` |
| `nila-gems/` | Nila Gems, gem and jewellery store concept | `nila-gems/manage/` |
| `cmb-freight/` | Colombo Freight, redesign of cmb-freight.com with 3D scenes: port, sea, air and road | none |

The computer shops and the gem store are fictional, with sample data. Photo credits are in each site's `CREDITS.md`.

## The computer shops

Each shop has its own look and its own pages. What they share is in `shop-core/`: prices and discounts, the cart, checkout, orders, stock, and the whole back office with its optional mini ERP (counter sales, invoices, returns, goods received, stock in and out, repairs, and rights for each person).

Everything runs in the visitor's browser. Orders, price changes and uploaded photos are kept in that browser only, and nobody is charged. **Settings, Start again** in the back office puts the sample data back.

| To change | Look in |
|---|---|
| Products, prices, categories, bundles, collections, shop addresses | `<shop>/data.js` |
| Colours and layout of one shop | `<shop>/style.css` |
| Colours of one shop's back office | `<shop>/manage/index.html` |
| Rules for prices, stock and orders | `shop-core/pricing.js`, `shop-core/store.js` |

There is nothing to build. To look at the sites on your own computer, run `python3 -m http.server` in this folder and open `http://localhost:8000`. To test the rules, run `npm test` in `shop-core/` (needs Node 22 or newer).
