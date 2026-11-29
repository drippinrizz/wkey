# WKeyClub material puppets

Open the packed `.blend` files in Blender 4.3. Each contains the editable skin, the body and facial armature, five fitted accessories and twelve named actions. The [browser catalog](../../apps/web/public/buddies/catalog.json) selects the GLBs. The [animation contract](../../docs/BUDDY-PERFORMANCE.md) describes the runtime controls.

| Asset | Construction |
| --- | --- |
| Gelatinous slime | Ten editable movement guides transfer mass into crests and pools. Every authored frame compensates for volume changes. The live skin flattens away from a nearby cursor and returns to its chosen corner. The rolled shoulder, curved contact line and suspended bubbles are editable geometry. |
| Paper bag | An open inner envelope, expanding cheek gussets, two opposing jaw hinges, independent eyelids and printed pupils. Each paper hand has shoulder, elbow and wrist controls. Reveal the separate `PuppeteerHand` mesh in Blender to inspect the human palm and wrist, the curled fingers weighted to the upper flap, and the thumb weighted to the lower jaw. |
| Paperclip | One swept steel wire. The two free ends bend independently as the outer loop plants, springs and counters the reach. The cross-pin carries two ceramic eyes and a voice reed. |
| Burnt toast | One closed slice: scorched crumb faces and a blistered, rounded crust, curled back slightly from the heat. Crust eyelids swing on the eyeballs like the bag's, two crumb lips ride separate jaw hinges over a dark slot, and the two shoulders of the loaf flap to wave. Butter, two smoke curls on a spring and a bread-bag clip in the user's colours. Motion stays small: no squash, lifts under 0.1 m. The [character study](concepts/toast.png) set the face. |

Run `blender -b -P art/buddies/studio_rigs.py` from the repository root to regenerate the packed sources, self-contained GLBs and manifests. Append `-- paperbag`, `-- wireclip`, `-- gelatinous-slime` or `-- toast` to build one model. The textures are included. The current gel exports physical transmission and IOR for standalone viewers. Its OBS shader measures the moving front and rear surfaces to calculate light transport on a transparent canvas.

To rebuild the bag’s paper stock and relief maps from an unprinted section of its material study, run `python art/buddies/paper_stock.py`. The toast’s crumb, crust and relief maps come from plain crumb in its character study: `python art/buddies/toast_stock.py`. To check the toast’s key poses and accessories, and to re-render its catalog poster, run `blender -b -P art/buddies/toast_review.py -- OUTPUT_DIR` (add `--poster` for the poster).

## Review every keyframe

Open the motion viewer in a browser from a local checkout. It plays the source poses at 24 fps and gives each character its own keyframe track. The historical runtime reel shows an earlier build applying independent facial controls and secondary motion. [Motion viewer](../../docs/studio-proof/animations.html) · [Historical runtime reel](../../docs/studio-proof/runtime-motions.mp4)

To regenerate the authored movie, run these commands at the repository root with Blender 4.3, the project’s npm dependencies, Python Playwright with Chromium, and FFmpeg installed. Pass `--chrome <path>` to the second command to use an installed Chrome.

```sh
blender -b -P art/buddies/keyframes.py -- --review-assets .data/animation-review/source-bake
python art/buddies/review_reel.py
```

## Art references

The original [two-material study](materials/study.jpg) and [three-character design study](../../docs/studio-proof/design-study.jpg) guided the artwork. The original paper reference supplies the paper-stock maps. The final jelly, puppeteer skin and steel are procedural. [Browser captures](../../docs/studio-proof/family.jpg)

<details><summary>Image-generation prompts</summary>

**Material study**

Create one wide editorial product photograph for the visual development of two practical screen companions: a real translucent olive-green slime and an original brown paper lunch bag hand puppet in the tradition of handmade movie-theater commercials. Only those two physical subjects in one continuous composition, separated by a little breathing room on the same charcoal-grey tabletop. Absolutely convincing 90mm studio macro photography, selective filmic lighting by a practical-effects workshop, extremely tactile premium art direction. The slime on the LEFT is a low, irregular heavy mass of actual clear viscoelastic gel, almost as wide as the bag is tall. Its surface folds over itself in one thick serpentine ribbon, suspends a few irregular tiny air pockets and one big compressed pocket, puddles outward in short asymmetrical fingers, strong wet sharp softbox reflections, peridot/olive glass transparency, transmitted highlights and a softly green pool of transmitted light on the table. It is a living abstract material. No face, eyes, mouth, limbs, triangles or molded dome on the slime. On the RIGHT a beautiful practical puppet made out of an actual inverted kraft lunch sack, three-quarter view, slouch and attitude, upper flap slightly cocked with a visible folded underside, mouth genuinely ajar revealing a narrow irregular shadow. An expressive deadpan sideways glance using only *two* loosely cut pieces of worn ivory paper with solid ink pupils under slightly different paper eyelids. Small folded expressive paper hands emerging from the sides. Everything crafted from real humble paper, pulp fibers and tiny tears visible, real origami side gussets and strong crinkled top folds, lively asymmetric silhouette. Strong recognizable silhouette at small sizes. Charming world-weary performer, on the verge of saying something dry. No logos, captions, labels, slogans, other objects, human hands, or extra characters. The scene should feel like a high-end photograph of physical puppets from a practical-effects set, with light raking across the paper and sparkling through the gel. Full objects with contact shadows; fill the frame well. Warm directional rim light and cool restrained gallery fill, subtle analog film grain, no poster graphics, no typography, no cartoon drawing, no plastic mascot face, no 3D game asset catalogue look.

**Three-character study**

Extend the visual development photograph to show all THREE WKeyClub characters, each fully visible, across a wide three-panel editorial photographic contact sheet. Use the reference as the exact identity and material benchmark for the LEFT clear peridot slime and MIDDLE original dry, half-lidded handmade kraft-paper puppet. On the RIGHT, photograph an original standing steel PAPERCLIP AI co-host on the same charcoal studio sweep. The right subject must read unmistakably as a real standard nested-loop office paperclip made from a single continuously bent length of round brushed stainless-steel wire, with two parallel long legs, rounded U bends, open inner end, narrow oval outline. It is slightly tilted in a curious lean. Give it a tiny pair of separately visible graphite bead eyes looking sideways, suspended on a slim transverse pin tucked under its top arch, a tiny deep-red enamel sleeve by the free wire tip. No eyebrows, no cartoon eyes, no arms or shoes. Actual gleaming silver wire, minute hairline scratches and controlled rectangular studio highlights, identical physical scale of detail to the two subjects in the reference. NO yellow paper, NO backing of any kind, no notes. All THREE photographed separated, seamless charcoal-gray tabletop, practical-effects workshop lighting and shallow but sufficiently focused field. Whole characters, equal visual weight, no overlap, ideal for viewing each design at a glance. Leave a generous margin of breathing room around each. Keep rich warm side light on the paper and complex internal reflections, floating bubbles, irregular sculpted folds in the liquid. The slime has no face. Strictly three subjects. No text, logos, labels or rough layout decorations. High-end tactile, photorealistic macro product photography.

</details>
