"""Builds merch/lookbook/: index.html plus downsized images of each print on a product mockup.

Usage: python3 merch/lookbook.py   (run build.mjs first)
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
PRINT = HERE / "print"
OUT = HERE / "lookbook"
IMG = OUT / "img"
IMG.mkdir(parents=True, exist_ok=True)


def shrink(name, width):
    src = next(PRINT.glob(f"{name}.*"))
    im = Image.open(src)
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    dest = IMG / f"{name}.webp"
    im.save(dest, "WEBP", quality=86, method=6)
    return f"img/{name}.webp", im.size


TEE = "M330 40 Q500 110 670 40 L860 110 L990 330 L840 400 L800 340 L800 1060 Q500 1080 200 1060 L200 340 L160 400 L10 330 L140 110 Z"
LONG = "M330 40 Q500 110 670 40 L860 110 L960 900 L860 925 L800 390 L800 1060 Q500 1080 200 1060 L200 390 L140 925 L40 900 L140 110 Z"


def garment(path, color, edge, img, x, y, w, h, hood=False, collar=True):
    hood_svg = (
        f'<path d="M320 60 Q500 -10 680 60 Q700 230 500 260 Q300 230 320 60 Z" fill="{color}" stroke="{edge}" stroke-width="6"/>'
        if hood else ""
    )
    collar_svg = f'<path d="M330 40 Q500 150 670 40" fill="none" stroke="{edge}" stroke-width="14" stroke-linecap="round"/>' if collar else ""
    return (
        f'<svg viewBox="0 0 1000 1100" role="img"><path d="{path}" fill="{color}" stroke="{edge}" stroke-width="6" stroke-linejoin="round"/>'
        f'{collar_svg}{hood_svg}<image href="{img}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="xMidYMin meet"/></svg>'
    )


def poster(img):
    return (
        '<svg viewBox="0 0 1000 1100" role="img">'
        '<rect x="170" y="60" width="660" height="880" fill="#1b1a20"/>'
        f'<image href="{img}" x="195" y="85" width="610" height="830" preserveAspectRatio="xMidYMid slice"/>'
        '<rect x="170" y="60" width="660" height="880" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="2"/></svg>'
    )


def mug(img):
    return (
        '<svg viewBox="0 0 1000 1100" role="img"><defs><clipPath id="mugc"><rect x="200" y="300" width="520" height="560" rx="26"/></clipPath>'
        '<linearGradient id="mugs" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".18" stop-color="#000" stop-opacity="0"/>'
        '<stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient></defs>'
        '<path d="M716 400 C860 400 870 700 716 720" fill="none" stroke="#eeece6" stroke-width="58"/>'
        '<path d="M716 400 C860 400 870 700 716 720" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="58"/>'
        '<rect x="200" y="300" width="520" height="560" rx="26" fill="#f4f2ec"/>'
        f'<g clip-path="url(#mugc)"><image href="{img}" x="-260" y="300" width="1440" height="560" preserveAspectRatio="none"/></g>'
        '<rect x="200" y="300" width="520" height="560" rx="26" fill="url(#mugs)"/>'
        '<ellipse cx="460" cy="302" rx="258" ry="22" fill="#e2dfd6"/></svg>'
    )


def sticker(img):
    return (
        '<svg viewBox="0 0 1000 1100" role="img"><g transform="rotate(-8 500 550)">'
        '<circle cx="508" cy="566" r="300" fill="#000" fill-opacity=".18"/>'
        f'<image href="{img}" x="200" y="250" width="600" height="600"/></g></svg>'
    )


ITEMS = []


def add(name, title, note, product, placement, stage, mock):
    ITEMS.append(dict(name=name, title=title, note=note, product=product, placement=placement, stage=stage, mock=mock))


p_heaven, _ = shrink("heaven-tee", 900)
p_shrine, _ = shrink("shrine-hoodie", 900)
p_apo, _ = shrink("apotheosis-tee", 900)
p_poster, _ = shrink("poster", 1100)
p_glow, _ = shrink("glow-key", 500)
p_sticker, _ = shrink("sticker", 600)
p_mug, _ = shrink("mug", 1400)

add("heaven-tee", "Heaven Window Tee", "The site's hero art, framed as an arched window.",
    "White tee", "Front, 12 × 16 in", "light",
    garment(TEE, "#F7F6F2", "#d8d6cf", p_heaven, 275, 165, 450, 600))
add("shrine-hoodie", "Shrine of the Key Hoodie", "Dusk sky in the site's purple gradient. Back print, Glow Key on the chest.",
    "Black hoodie", "Back, 12 × 16 in", "dark",
    garment(LONG, "#1c1a22", "#34303e", p_shrine, 280, 250, 440, 587, hood=True, collar=False))
add("apotheosis-tee", "Apotheosis Tee", "The 1,000,000 W achievement under the dark theme's night sky.",
    "Black tee", "Front, 12 × 16 in", "dark",
    garment(TEE, "#1c1a22", "#34303e", p_apo, 275, 165, 450, 600))
add("glow-key", "Glow Key", "The key and its halo on its own. Small enough for a chest print.",
    "Any tee or hoodie", "Left chest, 3.5 in", "dark",
    garment(TEE, "#1c1a22", "#34303e", p_glow, 560, 200, 170, 170))
add("poster", "Ascension Poster", "Full-bleed sky, the same scene as the site.",
    "Matte poster", "18 × 24 in", "mid", poster(p_poster))
add("mug", "Morning W Mug", "Wraparound sky with “one more W.” on the far side.",
    "11 oz ceramic mug", "Full wrap, 9 × 3.5 in", "mid", mug(p_mug))
add("sticker", "Sky Badge Sticker", "The white ring is the cut line.",
    "Vinyl sticker", "3 in circle", "mid", sticker(p_sticker))

files = {"heaven-tee": "heaven-tee.png", "shrine-hoodie": "shrine-hoodie.png", "apotheosis-tee": "apotheosis-tee.png",
         "glow-key": "glow-key.png", "poster": "poster.jpg", "mug": "mug.jpg", "sticker": "sticker.png"}


def card(it):
    f = PRINT / files[it["name"]]
    w, h = Image.open(f).size
    return f"""<article class="card">
  <div class="stage {it['stage']}">{it['mock']}</div>
  <div class="info">
    <h3>{it['title']}</h3>
    <p class="note">{it['note']}</p>
    <dl>
      <div><dt>Product</dt><dd>{it['product']}</dd></div>
      <div><dt>Placement</dt><dd>{it['placement']}</dd></div>
      <div><dt>Print file</dt><dd><code>merch/print/{files[it['name']]}</code><span class="px">{w} × {h} px</span></dd></div>
    </dl>
  </div>
</article>"""


html = f"""<title>W Key Club Merch</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap">
<style>
/* Layout: a sky hero carrying the poster, then product cards, then the launch plan. */
:root {{
  --bg: #F3F5F2; --fg: #10262b; --muted: #4f6266; --line: #d9e0dd; --surface: #ffffff;
  --stage-light: #e6ebe8; --stage-dark: #262331; --stage-mid: #dfe6e2;
  --accent: #1d6f78; --sky-a: #1d5f6c; --sky-b: #79b9b0; --sun: #fff4c9;
  --serif: 'Instrument Serif', Georgia, 'Times New Roman', serif;
  --body: 'Inter', system-ui, sans-serif;
  --mono: 'Space Mono', ui-monospace, monospace;
}}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{
  --bg: #121019; --fg: #EEEAF6; --muted: #a69fbc; --line: #2b2737; --surface: #1a1722;
  --stage-light: #2a2735; --stage-dark: #211e2b; --stage-mid: #24212f;
  --accent: #a995ff; --sky-a: #2d1b4e; --sky-b: #667eea; --sun: #e9dcff; color-scheme: dark }} }}
:root[data-theme="dark"] {{
  --bg: #121019; --fg: #EEEAF6; --muted: #a69fbc; --line: #2b2737; --surface: #1a1722;
  --stage-light: #2a2735; --stage-dark: #211e2b; --stage-mid: #24212f;
  --accent: #a995ff; --sky-a: #2d1b4e; --sky-b: #667eea; --sun: #e9dcff; color-scheme: dark }}
body {{ background: var(--bg); color: var(--fg); font: 15px/1.55 var(--body); }}
.hero {{ background: radial-gradient(circle at 70% 45%, var(--sun) 0%, transparent 45%), linear-gradient(160deg, var(--sky-a), var(--sky-b));
  margin-top: calc(-1 * env(safe-area-inset-top, 0px)); padding-top: calc(env(safe-area-inset-top, 0px) + 48px); padding-bottom: 48px; }}
.wrap {{ max-width: 1180px; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}
.hero .wrap {{ display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 40px; align-items: center; }}
.hero .copy {{ color: #fffdf3; min-width: 0; }}
.eyebrow {{ font: 700 12px var(--mono); letter-spacing: .16em; text-transform: uppercase; margin: 0 0 10px; opacity: .85; }}
h1 {{ font: 400 clamp(48px, 8vw, 96px)/.95 var(--serif); margin: 0 0 16px; text-wrap: balance; }}
h1 em {{ font-style: italic; }}
.lede {{ max-width: 52ch; margin: 0; font-size: 16px; opacity: .92; }}
.hero img {{ width: 100%; max-width: 420px; justify-self: center; box-shadow: 0 30px 60px rgba(0,0,0,.3); }}
main.wrap {{ padding-block: 8px 80px; }}
h2 {{ font: 700 12px var(--mono); letter-spacing: .16em; text-transform: uppercase; margin: 48px 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; gap: 12px; }}
h2 span {{ color: var(--muted); font-weight: 400; }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 20px; }}
.card {{ background: var(--surface); border: 1px solid var(--line); border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; min-width: 0; }}
.stage {{ aspect-ratio: 10 / 11; padding: 18px; max-width: 100%; }}
.stage.light {{ background: var(--stage-light); }} .stage.dark {{ background: var(--stage-dark); }} .stage.mid {{ background: var(--stage-mid); }}
.stage svg {{ width: 100%; height: 100%; display: block; }}
.info {{ padding: 16px 18px 18px; display: grid; gap: 8px; }}
h3 {{ font: 400 28px/1.05 var(--serif); margin: 0; }}
.note {{ margin: 0; color: var(--muted); }}
dl {{ margin: 6px 0 0; display: grid; gap: 4px; font-size: 13px; }}
dl div {{ display: grid; grid-template-columns: 84px 1fr; gap: 8px; }}
dt {{ color: var(--muted); font: 400 11px/1.9 var(--mono); text-transform: uppercase; letter-spacing: .08em; }}
dd {{ margin: 0; min-width: 0; overflow-wrap: anywhere; }}
code {{ font: 12px var(--mono); }}
.px {{ display: block; color: var(--muted); font: 11px var(--mono); }}
.plan {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 20px; }}
.plan section {{ background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 20px 22px; min-width: 0; }}
.plan h4 {{ font: 400 26px/1.1 var(--serif); margin: 0 0 8px; }}
.plan p, .plan li {{ color: var(--muted); margin: 0; }}
.plan ol {{ margin: 0; padding-left: 20px; display: grid; gap: 6px; }}
.plan strong {{ color: var(--fg); font-weight: 600; }}
@media (max-width: 720px) {{ .hero .wrap {{ grid-template-columns: 1fr; }} .hero img {{ max-width: 300px; }} }}
</style>
<header class="hero"><div class="wrap">
  <div class="copy">
    <p class="eyebrow">Drop 001 · 7 pieces · print-ready</p>
    <h1>W Key Club <em>merch</em></h1>
    <p class="lede">Every piece uses the art from the site: the stone-white W keycap floating in a sunlit sky. The key is a 3D render, so it stays sharp at full print size. The skies come in three versions, matching the site's default, gradient and dark themes.</p>
  </div>
  <img src="{p_poster}" alt="Poster: the W keycap glowing in a teal sky above clouds, with W KEY CLUB at the top">
</div></header>
<main class="wrap">
<h2>The lineup<span>{len(ITEMS)} pieces</span></h2>
<div class="grid">{''.join(card(i) for i in ITEMS)}</div>

<h2>Getting it live<span>fulfillment</span></h2>
<div class="plan">
  <section>
    <h4>Fastest: Fourthwall</h4>
    <p>A free hosted shop with print-on-demand built in. They print, ship, take payment and handle returns, with no inventory and no upfront cost. Link it from wkeyclub.com and the Discord.</p>
  </section>
  <section>
    <h4>More control: Printful</h4>
    <p>The same no-inventory model, with a wider catalog. Connect it to Shopify when you want the store on your own domain.</p>
  </section>
  <section>
    <h4>Launch steps</h4>
    <ol>
      <li>Pick blanks: <strong>Bella+Canvas 3001</strong> tees, a <strong>Cotton Heritage</strong> or <strong>Gildan 18500</strong> hoodie.</li>
      <li>Upload each file from <code>merch/print/</code> at the placement on its card.</li>
      <li>Order one sample of each before announcing. Gradients need a real-world check on fabric.</li>
    </ol>
  </section>
</div>
</main>"""

(OUT / "index.html").write_text(html)
print("wrote", OUT / "index.html", sum(f.stat().st_size for f in IMG.iterdir()) // 1024, "KB images")
