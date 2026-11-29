# WKeyClub art direction, v2: the studio, not the wallpaper

This supersedes the "higher fidelity" direction. Better art direction is not higher-fidelity artwork,
and WKeyClub is not a collection of video game wallpapers. It should feel like an independent creative
studio with an enormous range of artistic influences.

Scope: this governs the artwork inside products (scene plates, template concepts, previews, animation).
Storefront UI and copy stay under docs/DESIGN.md. Template authoring mechanics stay under docs/TEMPLATES.md.

## Why (evidence)

- Top-selling Etsy stream packs are cozy, cottagecore, and imaginative environments with 4.9 to 5.0
  ratings across dozens of reviews. Buyers praise appearance, quality, and ease of use.
- Buyers explicitly ask for two things the ratings hide: the ability to remove individual elements
  (one 4.9-rated pack's main complaint) and more decorative elements to arrange themselves.
- Demand for competitive, geometric, and neon work is real too (Stream Designz bestsellers include
  tactical and monochrome geometric packs). The problem was never the competitive lane. It was that
  all 14 of our previews were the same gamertag-first composition in 14 palettes.
- Twitch community feedback: excessive overlays distract from gameplay. In-game products win by
  restraint, not density.

Our differentiation: artistic variety, customization, animation, and a cohesive streaming experience.

## The dimensional system

A concept is a combination across five independent dimensions, never a palette swap. Fourteen
palettes gave us fourteen remixes. Five dimensions give us hundreds of genuinely different products.

| Dimension | Options (open list, add freely) |
|---|---|
| Theme | Space, tropical, fantasy, horror, countryside, urban, underwater, broadcast/retro media, sports |
| Experience | Nostalgic, competitive, unsettling, cozy, chaotic, funny, quiet, studious |
| Art medium | Claymation, risograph, pixel art, watercolor, analog collage, cel animation, gouache, felt stop-motion, Swiss graphic design, chalk and pencil |
| Motion language | Stop-motion stepping, environmental ambience, character loops, kinetic typography |
| Product | Starting Soon, BRB, overlays, alerts, widgets, thumbnails, banners, panels |

Rules for new concepts:

1. Every new concept must differ from every shipped concept on at least two dimensions.
2. No two concepts in the same release share an art medium.
3. A concept is named like a short film ("Motel After Midnight"), never like a style tag ("Neon v3").
4. Each concept ships with the customization buyers asked for: individually removable elements,
   movable decorative pieces, and editable text. The template kit already supports this
   (unlocked layers, `visibleWhen` toggles). Use it everywhere.
5. In-game overlays stay at the edges and stay quiet. The scene work lives on screens the game
   does not: Starting Soon, BRB, Intermission, Ending, Offline.

## Prompting rules

Write prompts like an animation creative director briefing a small studio, not like a render farm.

Banned vocabulary (these words converge every generator toward the same recognizable AI look):
cinematic, ultra-premium, game concept art, spectacular lighting, epic, stunning, breathtaking,
masterpiece, hyper-detailed, 8k, volumetric, octane, unreal engine, trending on artstation,
award-winning, dramatic, hero shot, glossy.

Every prompt must have:

1. A specific place and time, not a genre. "A cheap Florida motel at 2:17 AM" beats "a neon city".
2. A named art medium with its physical imperfections spelled out: misregistered printing, visible
   felt fibers, rough pencil outlines, authentic pixel placement, paper grain, brush pooling.
3. Two to four small repeatable events for the loop: a passing car, a flickering sign, a cat's tail,
   rain in an ashtray. Mundane beats spectacular.
4. A restrained named palette, three to five colors.
5. A tone in plain words: deadpan, comforting, slightly ridiculous, bored, aggressive.
6. A closing exclusion line: what the image must not be (photorealism, dramatic perspective,
   heroic lighting, glossy rendering, gradients, bloom, as fits the medium).

## Concept library

The first twelve. Concepts 1 to 5 are the founding briefs; 6 to 12 extend the system into
dimension combinations the first five do not cover. Dimensions are listed as
theme / experience / medium / motion.

### 1. Motel After Midnight
Urban Americana / funny, deadpan / flat hand-inked illustration / environmental ambience

> A looping animated television interstitial set outside a cheap Florida motel at 2:17 AM. Flat,
> imperfect hand-inked illustration. A plastic flamingo stands beneath a leaking air conditioner.
> A tiny car periodically passes in the distance. A vending machine flickers. Rain splashes into an
> overflowing ashtray. Restrained peach, burgundy and turquoise palette. Dry visual humor.
> Deliberately mundane composition. No photorealism, dramatic perspective, heroic lighting or
> glossy rendering.

### 2. Fireplace Ghost
Countryside / cozy, slightly ridiculous / felt stop-motion miniatures / character loops

> A little sheet ghost sits on a worn couch watching a fireplace. Independent stop-motion animation
> aesthetic, visibly imperfect felt and handmade miniature furniture. The ghost occasionally adjusts
> its blanket. A sleepy cat's tail moves. Rain runs down the window. Warm, comforting and slightly
> ridiculous. No smooth digital interpolation, no glossy rendering, no symmetrical staging.

### 3. Technical Difficulties
Retro broadcast / absurd, deadpan / limited cel animation / character loops

> An absurd late-night cable television bumper featuring an original anthropomorphic CRT television
> attempting to repair itself. Rough pencil outlines, limited cel animation, muted cream and olive
> colors, misregistered printing, analog imperfections and deadpan comedy. No clean vector lines,
> no modern gradients, no polish.

### 4. Ranked Ritual
Sports / competitive, aggressive / Swiss graphic design and zine collage / kinetic typography

> Experimental Swiss graphic design meets underground skateboarding magazines. Oversized condensed
> typography, torn monochrome photography, aggressive asymmetry, one fluorescent accent, rhythmic
> rotating graphic elements. Sophisticated sports identity rather than generic esports graphics.
> No neon glow, no hexagons, no carbon fiber, no metallic bevels.

### 5. The Aquarium
Underwater / bored, nostalgic / pixel art / environmental ambience

> An underwater pixel-art convenience store where fish slowly drift past the windows. A bored
> cashier reads a newspaper. The OPEN sign blinks irregularly. Authentic pixel placement and limited
> 32-color palette. No gradients, smooth vector rendering or artificial bloom.

### 6. Last Bus to the Moon
Space / nostalgic, quiet / risograph print / environmental ambience

> A two-color risograph print of a small lunar bus stop, seen from across a crater. A bench, a
> timetable, one streetlamp. The bus's headlights appear on the horizon every so often and never
> quite arrive. Dust drifts. The lamp hums and dims. Heavy print grain, visible misregistration
> between the fluorescent orange and deep blue layers, flat shapes, generous empty space. Lonely in
> a comfortable way. No stars rendered as glow, no nebula clouds, no photorealism, no third color.

### 7. Rain on the Greenhouse
Countryside / quiet, cozy / loose watercolor / environmental ambience

> A loose watercolor of the inside of a small glass greenhouse during steady rain, painted on
> visibly textured paper with pooling pigment and unpainted white edges. Drops run down the panes.
> A watering can drips. A moth bumps the glass twice and leaves. Steam rises from a mug on the
> potting bench. Sage, ochre and faded brick palette with the paper showing through. Unhurried and
> slightly damp. No digital smoothness, no outlines, no saturated color, no lens effects.

### 8. The Basement Light
Horror / unsettling, charming / claymation / stop-motion stepping

> A claymation basement at the bottom of a staircase, lit by one hanging bulb that sways gently.
> Thumbprints visible in every clay surface. Something small and round with two eyes peeks out from
> behind the water heater, ducks away, and peeks again. The bulb flickers at irregular intervals.
> A moth orbits it in stepped stop-motion. Dusty teal, liver brown and dim amber palette. Creepy the
> way a children's book is creepy, never gory. No photorealism, no film grain overlays, no jump-scare
> staging, no smooth motion.

### 9. Scrapyard Broadcast
Urban / chaotic, funny / analog collage / stop-motion jitter and kinetic typography

> An analog collage pirate TV station assembled from torn magazine paper, packing tape, ballpoint
> scribbles and photocopied textures. Cut-out letters jitter in place like a ransom note reading the
> headline. A cardboard antenna wobbles. A paper pigeon drops in, pecks at a staple, and leaves.
> Layers visibly overlap with hard cut edges and tape shine. Newsprint grey, safety orange and one
> blue ballpoint accent. Loud, cheap and proud of it. No digital gradients, no drop shadows, no
> clean alignment, no glossy rendering.

### 10. Hurricane Season
Tropical / deadpan, funny / flat midcentury gouache / environmental ambience

> A flat gouache beach weather station in the style of a 1960s airline poster, painted matte with
> visible brush texture. A palm tree leans in the wind at a committed angle. A seagull stands on the
> anemometer, which spins frantically. A hand-lettered sign reading SURF REPORT flaps on one nail.
> Clouds slide past in a single flat layer. Sun-bleached coral, sea foam, sand and storm grey
> palette. The joke is that nobody is worried. No photorealism, no lens flare, no depth of field,
> no airbrushed gradients.

### 11. The Potion Counter
Fantasy / cozy, commerce / storybook gouache / character loops

> A storybook gouache illustration of a tiny potion shop counter at closing time. Shelves of
> mismatched bottles, each a slightly wrong shape. One cauldron burps a lazy bubble on a loop. The
> shopkeeper's cat sleeps in the till drawer, one ear twitching. A candle flame leans and rights
> itself. Soft matte paint with visible brushwork and no outlines. Moss green, plum, candlelight
> yellow and parchment palette. Warm, small and slightly magical. No epic fantasy staging, no
> castles, no glowing runes, no photorealism, no particle effects.

### 12. Film Room
Sports / studious, competitive / chalkboard and technical pencil / kinetic diagrams

> A coach's film room blackboard, drawn in real chalk with dust, smudges and half-erased ghosts of
> previous plays. Play diagrams draw themselves on: circles, crosses, dashed routes, one route
> redrawn twice as if the coach changed their mind. A wall clock ticks. Chalk dust drifts in the
> projector beam. Blackboard green, chalk white and one taped-up red string accent. Serious about
> craft, quiet about it. No neon, no holograms, no esports hexagons, no 3D rendering, no glow.

## Adapting a concept to each product

The scene is the Starting Soon screen. Every other product is a variation inside the same world:

- **BRB**: the same scene with the inhabitant absent and one trace of them. The ghost's blanket on
  the empty couch. The cashier's newspaper on the counter. A BACK IN 5 note taped somewhere mundane.
- **Intermission / Ending / Offline**: time passes in the scene. The motel at dawn. The greenhouse
  after the rain stops. Chalkboard erased except the final score.
- **Overlay**: almost nothing. The concept's materials at the edges only: a strip of washi tape, a
  chalk line, two pixels of trim. The webcam frame carries the medium (felt border, torn paper edge,
  risograph registration marks). Gameplay stays untouched.
- **Alerts**: one short character beat in the concept's motion language. The ghost waves. The pigeon
  drops a letter. The CRT jumps. One second in, hold, one second out.
- **Widgets**: the concept's typography and one material, nothing else. A countdown on a motel
  letterboard. A goal bar as a chalk line being drawn.
- **Thumbnails**: the medium as a static composition built for 120 px legibility: the collage, the
  riso print, the gouache poster. Bold shapes first, texture second.

## Pipeline

- Generated stills and loop frames are ingested with `npx tsx scripts/ingest-scene.ts <file> <name>`
  into `apps/web/public/template-assets/samples/`. Add a `--grade <style>` pass when a plate must
  sit with a concept's palette (extend the grade list in the script per concept).
- Motion that generation cannot carry (stepped stop-motion, kinetic type, chalk draw-on) is an
  `effect` layer: browser runtime in `apps/web/src/lib/effects/` plus a static fallback in
  `packages/renderer/src/effects.ts` (see docs/TEMPLATES.md section 6). `paper-crumple` is the
  existing model for the stop-motion family.
- Previews stop being gamertag-first. The storefront preview is the scene doing its thing, with the
  creator's name present but not the subject. Regenerate with `npx tsx scripts/render-previews.ts`
  after each concept lands.
- Licensing rules in docs/TEMPLATES.md section 10 still apply: original work only, no game
  screenshots, key art, characters or third-party marks in any generated plate.
