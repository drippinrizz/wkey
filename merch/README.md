# WKeyClub merch

Merch for the WKeyClub creator-commerce site (`claude/wkeyclub-creator-commerce-jyk28m`),
built from that site's own brand: the 3D W keycap, the KEYCLUB wordmark, Archivo,
ink `#111110`, bone `#F3F1EA` and acid green `#C6FF3D`. The keycap uses the same 3D
model as the site's logo (`apps/web/src/components/brand/keycap-model.ts`), so renders
match what visitors see.

The text pieces use the stream screens the site sells: Be right back, Starting soon, Online and
Offline. They follow `docs/DESIGN.md`: sentence case, no puns, no em dashes.

Open `lookbook/index.html` for the mockups.

## Pieces

| Piece | Blank | File | Placement |
| --- | --- | --- | --- |
| Logo hoodie | Neon green hoodie (match to #C6FF3D) | `wordmark-ink.png` | chest, 11 in |
| Logo tee | Black heavyweight tee | `wordmark-bone.png` | chest, 11 in |
| Be right back hoodie | Black hoodie | `brb-front.png`, `brb-back.png` | chest 11 in; back neck 3.5 in |
| Online hoodie | Black hoodie | `online-front.png` | chest, 10 in |
| Starting soon tee | Ivory/bone tee | `starting-soon.png` | front, 11 in |
| Offline beanie | Black cuffed beanie | `offline-beanie.png` | cuff, 4 in embroidery |
| Keycap cap | Black dad hat | `hat-keycap.png` | front, 2.25 in embroidery |
| The W keycap | Custom keycap | `keycap-cream.png`, `keycap-acid.png` | product shots |
| Keycap sticker | Die-cut vinyl | `sticker.png` | 4 in; white edge is the cut line |

All files in `print/` are transparent PNGs at 300 DPI.

## Rebuilding

```sh
cd merch && npm install
node build.mjs          # renders render/designs.js to print/
python3 lookbook.py     # builds lookbook/ (needs Pillow)
```

`render/keycap.js` is the site's keycap model and lighting, ported to plain JS.
`render/designs.js` holds every layout. Fonts are Archivo from the site (SIL OFL, see
`fonts/OFL-archivo.txt`).

## Selling

Fourthwall is the quickest: a free hosted shop with print on demand, embroidery and
custom keycaps. Printful with Stripe or Shopify works if the shop should live inside
wkeyclub.com later. Order one of each before launch, and check the neon green against
the site's green.

## Heads-up on deploys

`main`'s `.github/workflows/deploy.yml` uploads the whole repo to `public_html/`. Add
`**/merch/**` to its `exclude:` list before merging, or this folder goes live.
