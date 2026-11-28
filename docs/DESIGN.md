# WKeyClub design & copy rules

These rules exist because the first build shipped nearly every pattern that practitioners list as
"AI slop" tells (eyebrow labels, numbered `01 / 02` sections, mono all-caps micro-labels, one
accent-coloured headline word, permanent dark mode with grey text and a single neon splash, borders
around every block, stat rows, marquees, arrow-suffixed buttons, fade-in-on-scroll, em dashes,
rule-of-three taglines, "X, not Y" lines, puns). Sources: Paralect "21 patterns", buildtolaunch,
theaicliff, developersdigest, illos.dev, Fast Company on "it's not X, it's Y".

The fix is not a different coat of paint. It is: **the products lead, the type is calm, the copy is specific.**

## Visual

- **Products are the hero.** Show real template renders big. Text supports the image, never the other way round.
- **One typeface for the interface:** Archivo. Sentence case everywhere. Weights 400 (text), 600 (UI), 800 (headings).
  Heading sizes are moderate (h1 40–64px desktop, 32–40px mobile). No all-caps headings, no outlined/stroked words,
  no oversized poster type outside product imagery.
- **No eyebrow labels.** No `[ 01 ]`, no numbered sections, no small caps-locked word above every heading, no pill badges
  above headlines. If a heading needs context, write a better heading.
- **Monospace only for technical values**: URLs, pixel sizes (`1920 × 1080`), keyboard shortcuts, order ids. Never for labels or buttons.
- **Labels and meta text** are sentence case, normal tracking, 13–14px, in `--color-bone-2` (readable), not faded grey.
- **Colour:** near-black background (`#111110`), warm off-white text at full contrast. The acid green (`#C6FF3D`) is the
  brand colour and is used for exactly two things: the primary action on a page and focus rings. Never on a headline word,
  never as glow, never on decorative lines.
- **Fewer boxes.** Group with spacing and alignment. Use a border only when it separates something functional
  (inputs, tables, the cart summary). Product cards are image + text, no frame.
- **One radius** (6px) for buttons, inputs, images and panels. No sharp/round mixing.
- **No decoration for its own sake:** no grid backgrounds, no grain, no marquees, no glowing dots, no stat rows,
  no count-up numbers, no hover-lift on cards, no fade-in-on-scroll.
- **Icons:** only where they carry meaning (cart, close, play). No emoji, no ✦ ornaments.
- **Buttons:** sentence case, verb first, no arrow glyphs. "Add to cart", "Customize", "Buy for $49", "Copy URL".

## Copy

- **No em dashes.** Use a period or a comma. (Rule for the codebase: `—` should not appear in UI strings.)
- **No "X, not Y" / "It's not X, it's Y" constructions.**
- **No rule-of-three lists** in headings and taglines ("fast, flexible and affordable"). If there are three real things,
  list them as a list with specifics.
- **No puns or gaming wordplay** in UI chrome: no "respawn", "out of bounds", "control room", "the drop", "insert coin",
  "level up". (Template designs themselves may use game language. That is product content.)
- **No slogans ending in a period as headings.** Headings say what is on the page: "Stream overlays", "Your library",
  "Sign in".
- **Be specific.** Prefer facts to adjectives: sizes, file types, what's included, price, how long it takes.
  "6 screens: Starting Soon, BRB, Intermission, Just Chatting, Ending, Offline" beats "everything you need".
- **Plain verbs, short sentences, second person.** Contractions are fine.
- The positioning line "Everything outside the game" is used once: the page title / meta description. Not as a recurring slogan.
