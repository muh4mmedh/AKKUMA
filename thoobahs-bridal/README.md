# Thoobah's Bridal Beauty: portfolio site

A one-page static site: `index.html` plus `assets/`. No build step. Deploys to Vercel as-is (import the folder, framework preset "Other").

## What's in it
- Hero with arched photo reveal, spinning seal and light parallax
- Marquee of event types, about the artist, services list (hover shows a photo on desktop)
- Portfolio gallery with filters (Bridal, Party, Homecoming, Engagement) and a lightbox (arrow keys, swipe, Esc)
- Before and after slider (placeholders until real pairs come in)
- Packages, booking steps, reviews carousel, FAQ
- Booking form that opens WhatsApp with the bride's details filled in, plus a floating WhatsApp button
- Scroll reveals, header that turns solid on scroll, progress line. All motion turns off for visitors who set "reduce motion".

## From the salon's Instagram (@thoobahs_bridalbeauty)
Name, "Bridal & Beauty Salon", and the bio lines "Luxury Redefined / Elegance & Precision / Beauty, Reimagined". Colours follow their branding: black, cream, champagne gold and deep bridal red.

## At-home service
The site says, in the brand's own voice ("We come to you"), that every service is done at the client's home or venue by appointment, from bridal makeup to a facial. It shows as a banner in Services, a line above the booking form, an FAQ answer and a marquee item. No team or staff is mentioned, and no prices or service areas were added for it.

## Placeholders to replace before going live
- Contact details are now real (from the client side, Dec 2026): WhatsApp 077 078 4286 and 074 083 4286, Instagram @thoobahs_bridalbeauty, Facebook page "Thoobahs bridal beauty" (name only; add the link in `SITE.facebook` once the exact page URL is confirmed). City still reads "Sri Lanka" and no address is shown.
- The hero headline is typed in the HTML (`<h1>`), change it there if the name changes.
- Services (`SERVICES`), packages and prices (`PACKAGES`), FAQ answers (`FAQS`), about text: all sample.
- Reviews (`REVIEWS`) are sample text and marked as such. Use real client reviews only.
- Portfolio gallery now uses 67 real photos of Thoobah's work by Sharp Photography, in three collections (Kandyan white, Red lehenga, Gold saree), watermarked and credited. They are used pending the photographer's permission: swap in clean copies later (see CREDITS.md). Hero, about, services and booking images are still Unsplash samples.
- Before and after: replace the two `.side` placeholders in `#cmp` with `<img>` tags of a real pair.
- Logo: the round "TB" mark is a stand-in. Drop in the salon's real logo file.
