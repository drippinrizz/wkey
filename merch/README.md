# W Key Club merch

Drop 001: 11 designs, built from the game's own lore (the keycap, the achievement
ladder, "the key presses you"). Open `lookbook.html` in a browser to see each design
on its product.

## Files

| Path | What it is |
| --- | --- |
| `print/*.png` | **Upload these.** Transparent PNG, 300 DPI, sized for standard print areas. |
| `svg/*.svg` | Vector sources. Install the fonts in `fonts/` before opening them in Illustrator, Figma or Inkscape. |
| `designs.mjs` | Every design as code. Change colors, copy or layout here. |
| `build.mjs` | Re-renders `svg/` and `print/` (plus `preview/sheet.png`, a contact sheet). |
| `lookbook.mjs` | Re-renders `lookbook.html`. |
| `fonts/` | Archivo Black, Anton, Graduate, UnifrakturMaguntia, Space Mono. All SIL Open Font License, fine for merch. |

Rebuild after any edit:

```sh
node merch/build.mjs && node merch/lookbook.mjs
```

(Needs Node 18+ and Playwright with Chromium.)

## Lineup

| Design | Product | Placement | File |
| --- | --- | --- | --- |
| Infinite Loop Tour | Black tee | Back, 12 x 16 in | `loop-tour.png` |
| Club Key | Black tee (front of the tour tee) | Left chest, 3.5 in | `club-key.png` |
| Only Forward | Black tee | Front, 12 in | `only-forward.png` |
| The Key Presses You | Black tee or hoodie | Front, 12 in | `key-presses-you.png` |
| WKC Dad Hat | Black dad hat | Front embroidery, 4 in | `hat.png` |
| Keycap Sticker | 3 in die-cut vinyl | White border = cut line | `sticker.png` |
| Dept. of Repetition | Heather grey crewneck | Front, 11 in | `collegiate.png` |
| Find the W | Natural canvas tote | Front, 11 in | `wall.png` |
| W About It | White tee | Front, 11 in | `w-about-it.png` |
| Higher Self | White tee | Front, 11 in | `higher-self.png` |
| Wordmark Lockup | Black crewneck or hoodie | Center chest, 10 in | `lockup.png` |

The first six are the launch drop. Hold the rest for a second announcement.

## Fulfillment

- **Fastest: Fourthwall.** Free hosted shop with print-on-demand built in. They print,
  ship, take payment and handle returns. No inventory, no upfront cost.
- **More control: Printful** connected to Shopify (or Etsy). Wider catalog and good
  embroidery; use it when you want the shop on your own domain.

Suggested blanks: Bella+Canvas 3001 tee, Gildan 18000 crewneck, a cotton dad hat.
Order one sample of each launch item before announcing.

### Print notes

- Designs for black garments use a near-black ink (`#15131C`) for keycap outlines. On a
  black shirt it's nearly invisible, which is intended. If the printer asks, it can be
  knocked out.
- The hat file uses two thread colors and no small text. Most POD services will
  re-digitize it for embroidery; check the stitch preview before approving.

## Heads-up on deploys

`.github/workflows/deploy.yml` uploads the whole repo to `public_html/` when `main`
changes. If this folder is merged as-is, it goes live at `wkeyclub.com/merch/`. Add
`**/merch/**` to the workflow's `exclude:` list to keep it off the site.
