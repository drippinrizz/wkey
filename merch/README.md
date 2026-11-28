# WKeyClub merch

## Current drop (live on Fourthwall)

Three Lane Seven LS17001 super heavyweight hoodies (16.5 oz, oversized, no drawcords),
$68 each. Source art is in `art/`. `art/drop-mockups.webp` is the reference.

| Hoodie | Color | Front, left chest | Back |
| --- | --- | --- | --- |
| Hold W | Black | `chest-hold-w.png` (3D keycap) | `back-hold-w.png` |
| Forward Only | Cream | `chest-forward-only.png` (WKEYCLUB + acid bar) | `back-forward-only.png` |
| No Reverse | Asphalt | `chest-no-reverse.png` (keycap in brackets) | `back-no-reverse.png` |

The back files are the art in `art/`, upscaled 3x (Lanczos plus a light unsharp mask)
to about 3300 x 4100 px. The originals are 1122 x 1402, so redraw them at full size
for the sharpest print. Chest marks are rendered by `node build.mjs chest-hold-w
chest-forward-only chest-no-reverse`.

The earlier Club and Online/Offline hoodies are hidden in Fourthwall, not deleted.

---

## Earlier pieces

Merch for the WKeyClub creator-commerce site (`claude/wkeyclub-creator-commerce-jyk28m`),
built from that site's own brand: the 3D W keycap, the KEYCLUB wordmark, Archivo,
ink `#111110`, bone `#F3F1EA` and acid green `#C6FF3D`. The keycap uses the same 3D
model as the site's logo (`apps/web/src/components/brand/keycap-model.ts`), so renders
match what visitors see.

Copy follows the site's `docs/DESIGN.md`: sentence case, no puns, no em dashes.

Open `lookbook/index.html` for the mockups.

## Club logo

WKEY over CLUB, both lines justified to the same width in Archivo Extra Condensed 900,
with MEMBERS ONLY underneath. It's the main product, sold in colorways the way
name-logo streetwear brands do it.

| Colorway (garment / ink) | File |
| --- | --- |
| Black / Acid, cap Black / Acid, tee Black / Acid | `club-stack-acid.png` |
| Black / Bone, Cobalt / Bone | `club-stack-bone.png` |
| Bone / Ink, Acid / Ink, Bubble pink / Ink, tee Bone / Ink | `club-stack-ink.png` |

Hoodie and tee: centre chest, 10 in wide, about 3 in below the collar. Cap: front,
2.5 in (embroidery or 3D puff).

## Essentials

Small embroidered marks, tonal thread, heavyweight blanks in black, ecru and charcoal.
The only color is the green status dot.

| Piece | Blank | Files |
| --- | --- | --- |
| Online hoodie | Independent IND4000, black | `online-chest.png` left chest 3 in (bone + acid thread); `nape-bone.png` back neck 2 in |
| Offline hoodie | Independent IND4000, bone | `offline-chest.png` left chest 3 in (ink + grey thread); `nape-ink.png` back neck 2 in |
| Keycap tee | Comfort Colors 1717, black | `keycap-tonal-black.png` left chest 1.75 in (tonal); `nape-bone.png` |
| Wordmark crewneck | Independent SS3000, charcoal | `lockup-tonal-charcoal.png` centre chest 4 in, 3 in below the collar |
| Keycap cap | Yupoong 6245CM, black | `keycap-bone.png` front 2 in |
| The W keycap | Custom keycap | `keycap-cream.png` product shot |

`detail-*.png` are close-up renders of the embroidery for the store and lookbook,
not print files.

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
