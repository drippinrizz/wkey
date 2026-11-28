# W Key Club: Members' Collection

The merch treats W Key Club as a members' club with a football-kit side, not a
game shirt. The game shows up only as in-jokes for players:

- the Auto Click power-up is the kit's shirt sponsor
- every achievement tier is a kit back (name plus W count as the number)
- "press W to continue" is printed under the back collar
- the product is a real custom W keycap

Club colors: green `#1E3A2F`, bone `#EFE7D6`, and the site's purple `#5B4BB7` for
the away kit. Type: Libre Caslon (club), Big Shoulders Display (kit). All artwork is
one color, so the same files work for embroidery, screen print and DTG.

Open `lookbook/index.html` for the mockups.

## Lineup

| Piece | Blank | Files |
| --- | --- | --- |
| Members Cap | Unstructured dad hat, forest green | `cap-cream.png`: front, 2.25 in embroidery |
| Crest Tee | Heavyweight tee (e.g. Comfort Colors 1717), bone | `crest-green.png`: left chest 3.5 in; `nape-green.png`: back neck 3 in |
| Home Kit | Sports tee with contrast V-neck, or an AOP jersey, green | `kit-front-cream.png`: center chest 10 in; `kit-back-<tier>.png`: back 11 in |
| Away Kit (drop 2) | Same, in purple | `kit-front-cream.png` + `kit-back-apotheosis.png` |
| Club Hoodie | Heavyweight hoodie, forest green | `wordmark-cream.png`: chest 4 in embroidery |
| The W Key | Custom keycap (Fourthwall offers these) | `keycap-legend-green.png`; product shots `keycap-cream.png`, `keycap-green.png` |

There are 13 kit backs, one per achievement, from `kit-back-lil-dub.png` (5) to
`kit-back-apotheosis.png` (1M). Sell them as variants of the Home Kit. Cream
versions of the crest and nape files are included for dark garments.

## Files

| Path | What it is |
| --- | --- |
| `print/` | Upload these. Transparent PNGs at 300 DPI. |
| `svg/` | Vector sources (needs the fonts in `fonts/`). |
| `club/designs.mjs` | All club artwork as code: crest, marks, kit type, tiers. |
| `club/build.mjs` | Renders `club/designs.mjs` to `print/` and `svg/`. |
| `build.mjs`, `scene/` | Renders the 3D keycap product shots. |
| `lookbook.py` | Builds `lookbook/` (needs Pillow). |
| `fonts/` | Libre Caslon Text, Big Shoulders Display and others. All SIL Open Font License. |

Rebuild everything:

```sh
cd merch && npm install
node club/build.mjs && node build.mjs && python3 lookbook.py
```

## Fulfillment

Fourthwall is the fastest route: a free hosted store with print-on-demand, and it
makes custom keycaps. Use Printful with Shopify if you want the store on your own
domain. Order a sample of everything before announcing.

## Heads-up on deploys

`.github/workflows/deploy.yml` uploads the whole repo to `public_html/` when `main`
changes. Add `**/merch/**` to its `exclude:` list before merging, or this folder goes
live at `wkeyclub.com/merch/`.
