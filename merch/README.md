# W Key Club merch

Drop 001: 7 pieces built on the site's hero art, a stone-white W keycap glowing in
a sunlit sky (`w.png`). The keycap is a real 3D render (three.js), and the sky, sun
rays, clouds and colored specks are painted procedurally. Everything stays sharp at
full print size, unlike the 500 px site image.

The sky comes in three versions that match the site's themes:

- **day**: the teal and gold sky from `w.png`
- **dusk**: the site's `#667eea → #764ba2` gradient
- **night**: the dark theme's `#2d1b4e → #1a1a2e`, with stars

Open `lookbook/index.html` to see each piece on its product.

## Files

| Path | What it is |
| --- | --- |
| `print/` | **Upload these.** Garment prints are transparent 300 DPI PNGs. The poster and mug are full-bleed JPEGs. |
| `scene/scene.js` | The renderer: 3D keycap, sky, rays, clouds, palettes. |
| `scene/designs.js` | Each product's layout, text and size. Edit this to change a design. |
| `build.mjs` | Renders `print/`. Run `node build.mjs` for everything or `node build.mjs poster` for one piece. |
| `preview.mjs` | Quick low-res render: `node preview.mjs heaven-tee 0.33` writes to `preview/`. |
| `lookbook.py` | Rebuilds `lookbook/` from `print/` (needs Pillow). |
| `fonts/` | Archivo Black, Instrument Serif, Space Mono. All SIL Open Font License, so fine for merch. |

Setup: `cd merch && npm install`. This needs Node 18+ and Playwright with Chromium.

## Lineup

| Piece | Product | Placement | File |
| --- | --- | --- | --- |
| Heaven Window Tee | White tee | Front, 12 x 16 in | `heaven-tee.png` |
| Shrine of the Key Hoodie | Black hoodie | Back, 12 x 16 in | `shrine-hoodie.png` |
| Glow Key | Any tee or hoodie (hoodie chest) | Left chest, 3.5 in | `glow-key.png` |
| Apotheosis Tee | Black tee | Front, 12 x 16 in | `apotheosis-tee.png` |
| Ascension Poster | Matte poster | 18 x 24 in (200 DPI) | `poster.jpg` |
| Morning W Mug | 11 oz mug | Full wrap, 9 x 3.5 in | `mug.jpg` |
| Sky Badge Sticker | Vinyl sticker | 3 in circle; the white ring is the cut line | `sticker.png` |

## Fulfillment

- **Fastest: Fourthwall.** A free hosted shop with print-on-demand built in. They
  print, ship, take payment and handle returns. No inventory and no upfront cost.
- **More control: Printful**, connected to Shopify, when you want the store on your
  own domain.

Check each product's print template for exact dimensions, especially the mug wrap,
and scale the files to fit. Order one sample of everything before announcing:
soft gradients and glows on fabric need a real-world check.

## Heads-up on deploys

`.github/workflows/deploy.yml` uploads the whole repo to `public_html/` when `main`
changes. Merged as-is, this folder (about 50 MB of print files) would go live at
`wkeyclub.com/merch/`. Add `**/merch/**` to the workflow's `exclude:` list first.
