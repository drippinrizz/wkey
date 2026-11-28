"""Builds merch/lookbook/ (index.html + img/) for the Members' Collection.

Usage: python3 merch/lookbook.py   (after node merch/club/build.mjs and node merch/build.mjs)
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
PRINT, OUT = HERE / "print", HERE / "lookbook"
IMG = OUT / "img"
IMG.mkdir(parents=True, exist_ok=True)
for f in IMG.glob("*"):
    f.unlink()

GREEN, CREAM, PURPLE, BONE = "#1E3A2F", "#EFE7D6", "#5B4BB7", "#E6DECB"


def img(name, width=700):
    im = Image.open(PRINT / f"{name}.png")
    im.thumbnail((width, width * 4))
    im.save(IMG / f"{name}.webp", "WEBP", quality=90, method=6)
    return f"img/{name}.webp", im.size


def art(name, x, y, w, width=700):
    src, (iw, ih) = img(name, width)
    h = w * ih / iw
    return f'<image href="{src}" x="{x}" y="{y}" width="{w}" height="{h:.1f}"/>'


def shade(fill, dark=False):
    """Soft cloth shading laid over a garment path (clip id 'g')."""
    a = 0.22 if dark else 0.10
    return (
        f'<rect x="0" y="0" width="1000" height="1120" fill="url(#side)" opacity="{1.6 if dark else 1}"/>'
        f'<ellipse cx="250" cy="520" rx="60" ry="300" fill="#000" opacity="{a * 0.5}" filter="url(#soft)"/>'
        f'<ellipse cx="760" cy="600" rx="50" ry="320" fill="#000" opacity="{a * 0.45}" filter="url(#soft)"/>'
        f'<ellipse cx="520" cy="900" rx="260" ry="40" fill="#fff" opacity="{0.06 if dark else 0.25}" filter="url(#soft)"/>'
    )


DEFS = (
    '<defs><linearGradient id="side" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".12"/>'
    '<stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/>'
    '<stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>'
    '<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter></defs>'
)

TEE = ("M312 52 C360 70 420 80 500 80 C580 80 640 70 688 52 L868 118 C905 132 930 160 945 196 L1000 340 L832 402 "
       "L800 330 L806 1060 C806 1080 795 1090 770 1092 L230 1092 C205 1090 194 1080 194 1060 L200 330 L168 402 L0 340 "
       "L55 196 C70 160 95 132 132 118 Z")
HOODIE = ("M300 80 C360 92 430 100 500 100 C570 100 640 92 700 80 L870 140 C930 160 952 200 958 250 L990 940 L868 958 "
          "L815 430 L812 990 L188 990 L185 430 L132 958 L10 940 L42 250 C48 200 70 160 130 140 Z")


def tee(color, *layers, back=False, kit_trim=None):
    dark = color in (GREEN, PURPLE, "#16141c")
    edge = "#00000033"
    neck = ("M312 52 C400 92 600 92 688 52" if back else "M330 54 C380 150 620 150 670 54")
    inner = "" if back else f'<path d="M330 54 C380 150 620 150 670 54 C620 70 380 70 330 54 Z" fill="#000" opacity=".25"/>'
    trim = ""
    if kit_trim:
        if not back:
            trim += f'<path d="M352 58 L500 214 L648 58" fill="none" stroke="{kit_trim}" stroke-width="26" stroke-linejoin="round"/>'
            inner = f'<path d="M352 58 L500 214 L648 58 C600 72 400 72 352 58 Z" fill="#000" opacity=".28"/>'
        else:
            trim += f'<path d="M312 52 C400 92 600 92 688 52" fill="none" stroke="{kit_trim}" stroke-width="22"/>'
        trim += (f'<path d="M14 314 L178 376" stroke="{kit_trim}" stroke-width="16"/>'
                 f'<path d="M986 314 L822 376" stroke="{kit_trim}" stroke-width="16"/>')
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}<clipPath id="g"><path d="{TEE}"/></clipPath>'
        f'<path d="{TEE}" fill="{color}"/>{inner}'
        f'<g clip-path="url(#g)">{shade(color, dark)}</g>'
        f'<path d="{neck}" fill="none" stroke="{edge}" stroke-width="20" stroke-linecap="round"/>'
        f'<path d="M10 314 L178 376 M990 314 L822 376 M198 1056 L802 1056" stroke="{edge}" stroke-width="3" stroke-dasharray="10 8"/>'
        f'{trim}{"".join(layers)}'
        f'<path d="{TEE}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="3"/></svg>'
    )


def hoodie(color, *layers):
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}<clipPath id="g"><path d="{HOODIE}"/></clipPath>'
        f'<path d="M300 84 C290 -20 710 -20 700 84 C680 150 600 175 500 178 C400 175 320 150 300 84 Z" fill="{color}"/>'
        f'<path d="M300 84 C290 -20 710 -20 700 84" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="4"/>'
        f'<path d="{HOODIE}" fill="{color}"/>'
        f'<g clip-path="url(#g)">{shade(color, True)}'
        f'<rect x="180" y="990" width="640" height="0" fill="#000"/></g>'
        f'<path d="M318 86 C340 200 430 250 500 262 C570 250 660 200 682 86 C640 150 560 175 500 178 C440 175 360 150 318 86 Z" fill="#000" opacity=".35"/>'
        f'<path d="M318 86 C340 200 430 250 500 262 M682 86 C660 200 570 250 500 262" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="5"/>'
        f'<path d="M462 240 L452 440 M538 240 L548 440" stroke="{CREAM}" stroke-width="9" stroke-linecap="round"/>'
        f'<rect x="444" y="436" width="16" height="34" rx="4" fill="#cfc7b4"/><rect x="540" y="436" width="16" height="34" rx="4" fill="#cfc7b4"/>'
        f'<path d="M300 700 L700 700 L760 950 L240 950 Z" fill="#000" opacity=".12"/>'
        f'<path d="M300 700 L700 700 L760 950 L240 950 Z" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="4"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="{color}"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="#000" opacity=".18"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="{color}"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="#000" opacity=".2"/>'
        f'{"".join(layers)}'
        f'<path d="{HOODIE}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/></svg>'
    )


def cap(color, mark):
    crown = "M170 560 C170 250 330 130 500 130 C670 130 830 250 830 560 Z"
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}<g transform="translate(0 160)">'
        f'<clipPath id="cc"><path d="{crown}"/></clipPath>'
        f'<path d="{crown}" fill="{color}"/>'
        f'<g clip-path="url(#cc)"><ellipse cx="300" cy="420" rx="160" ry="260" fill="#fff" opacity=".07" filter="url(#soft)"/>'
        f'<ellipse cx="800" cy="460" rx="120" ry="260" fill="#000" opacity=".25" filter="url(#soft)"/></g>'
        f'<path d="M500 132 L500 560 M500 132 C380 200 320 380 300 560 M500 132 C620 200 680 380 700 560" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="4"/>'
        f'<circle cx="500" cy="138" r="22" fill="{color}" stroke="#000" stroke-opacity=".3" stroke-width="4"/>'
        f'<circle cx="370" cy="262" r="8" fill="#000" opacity=".35"/><circle cx="630" cy="262" r="8" fill="#000" opacity=".35"/>'
        f'{mark}'
        f'<path d="M120 560 C260 520 740 520 880 560 C905 640 780 728 500 736 C220 728 95 640 120 560 Z" fill="{color}"/>'
        f'<path d="M120 560 C260 520 740 520 880 560 C905 640 780 728 500 736 C220 728 95 640 120 560 Z" fill="#000" opacity=".18"/>'
        f'<path d="M150 585 C300 550 700 550 850 585 M175 615 C320 585 680 585 825 615" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3" stroke-dasharray="9 7"/>'
        f'</g></svg>'
    )


_uid = [0]


def uniq(svg):
    """Give each mockup its own clip/filter/gradient ids (they share one page)."""
    import re
    _uid[0] += 1
    n = _uid[0]
    for i in set(re.findall(r'id="([a-z]+)"', svg)):
        svg = svg.replace(f'id="{i}"', f'id="{i}{n}"').replace(f'url(#{i})', f'url(#{i}{n})')
    return svg


def pair(a, b):
    return f'<div class="pair">{a}{b}</div>'


tee, hoodie, cap = (lambda f: lambda *a, **k: uniq(f(*a, **k)))(tee), (lambda f: lambda *a, **k: uniq(f(*a, **k)))(hoodie), (lambda f: lambda *a, **k: uniq(f(*a, **k)))(cap)

crest_g = art("crest-green", 586, 222, 128)
crest_c = art("crest-cream", 586, 222, 128)
nape_g = art("nape-green", 420, 112, 160)
kit_front = art("kit-front-cream", 300, 300, 400)
crest_c_small = art("crest-cream", 604, 205, 96)
back_looped = art("kit-back-looped-up", 290, 150, 420)
back_apo = art("kit-back-apotheosis", 290, 150, 420)
wordmark = art("wordmark-cream", 350, 520, 300)
cap_mark = art("cap-cream", 420, 270, 160)

keys = []
for k in ("keycap-cream", "keycap-green"):
    src, _ = img(k, 700)
    keys.append(f'<img src="{src}" alt="">')

TIERS = [("LIL DUB", "5"), ("WARMING WUP", "25"), ("LOWERCASE LEGEND", "100"), ("WPRESSION SESSION", "250"),
         ("LOOPED UP", "500"), ("1000 WAILS", "1000"), ("THE WOKE W", "10K"), ("THE WHISPERING W", "25K"),
         ("WANDERER", "50K"), ("WREFLECTION ETERNAL", "100K"), ("DEVOTEE", "250K"), ("SHRINE OF THE KEY", "500K"),
         ("APOTHEOSIS", "1M")]

PRODUCTS = [
    ("Members Cap", "Unstructured dad hat, club green. The keycap mark is embroidered in bone thread, with nothing else on it.",
     cap(GREEN, cap_mark), "cap-cream.png · front, 2.25 in embroidery", "stage-bone", "Drop 1"),
    ("Crest Tee", "Heavyweight bone tee. A small crest on the chest, and “press W to continue” under the back collar.",
     pair(tee(CREAM, crest_g), tee(CREAM, nape_g, back=True)), "crest-green.png · left chest 3.5 in<br>nape-green.png · back neck 3 in", "stage-sand", "Drop 1"),
    ("Home Kit", "Football-shirt cut in club green. The sponsor is the in-game power-up. The back carries your tier.",
     pair(tee(GREEN, crest_c_small, kit_front, kit_trim=CREAM), tee(GREEN, back_looped, back=True, kit_trim=CREAM)),
     "kit-front-cream.png · center chest 10 in<br>kit-back-*.png · back 11 in (13 tiers)", "stage-bone", "Drop 1"),
    ("Away Kit", "The same kit in the site's purple. Only for people who reached the top: Apotheosis, 1M.",
     pair(tee(PURPLE, crest_c_small, kit_front, kit_trim=CREAM), tee(PURPLE, back_apo, back=True, kit_trim=CREAM)),
     "kit-back-apotheosis.png · back 11 in", "stage-sand", "Drop 2"),
    ("Club Hoodie", "Heavyweight green hoodie with a small embroidered wordmark. Reads as a club, not a game.",
     hoodie(GREEN, wordmark), "wordmark-cream.png · chest 4 in embroidery", "stage-bone", "Drop 1"),
    ("The W Key", "A real, custom W keycap in bone and green. Put the club on your keyboard.",
     f'<div class="keys">{"".join(keys)}</div>', "keycap-legend-green.png · keycap legend", "stage-sand", "Drop 1"),
]


def card(p):
    title, note, stage, files, cls, drop = p
    return f"""<article class="card">
  <div class="stage {cls}">{stage}</div>
  <div class="info">
    <div class="row"><h3>{title}</h3><span class="drop">{drop}</span></div>
    <p>{note}</p>
    <p class="files">{files}</p>
  </div>
</article>"""


tiers = "".join(f'<li><span class="n">{n}</span><span class="t">{t.title() if not t[0].isdigit() else t}</span></li>' for t, n in TIERS)
crest_src, _ = img("crest-green", 600)
crest_dark, _ = img("crest-cream", 600)

html = f"""<title>W Key Club Members</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800;900&family=Inter:wght@400;500;600&family=Libre+Caslon+Text:wght@400;700&display=swap">
<style>
/* Layout: club-letterhead hero with the crest, product cards in pairs, tier ladder, launch notes. */
:root {{
  --bg: #F1EBDD; --fg: #1E3A2F; --muted: #5b6b62; --line: #d8cfbb; --surface: #F8F4EA;
  --bone: #E9E1CF; --sand: #DDD3BD; --accent: #5B4BB7;
  --serif: 'Libre Caslon Text', Georgia, serif; --body: 'Inter', system-ui, sans-serif;
  --ath: 'Big Shoulders Display', 'Arial Narrow', sans-serif;
}}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{
  --bg: #15231d; --fg: #EFE7D6; --muted: #a8b3a9; --line: #2c3f36; --surface: #1a2b24;
  --bone: #E9E1CF; --sand: #DDD3BD; --accent: #a89bff; color-scheme: dark }} }}
:root[data-theme="dark"] {{
  --bg: #15231d; --fg: #EFE7D6; --muted: #a8b3a9; --line: #2c3f36; --surface: #1a2b24;
  --bone: #E9E1CF; --sand: #DDD3BD; --accent: #a89bff; color-scheme: dark }}
body {{ background: var(--bg); color: var(--fg); font: 15px/1.6 var(--body); }}
.wrap {{ max-width: 1180px; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}
header.wrap {{ padding-block: 56px 40px; display: grid; grid-template-columns: 200px 1fr; gap: 40px; align-items: center; border-bottom: 1px solid var(--line); }}
.crest {{ width: 100%; }}
.crest.dark {{ display: none; }}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) .crest.light {{ display: none; }} :root:not([data-theme="light"]) .crest.dark {{ display: block; }} }}
:root[data-theme="dark"] .crest.light {{ display: none; }} :root[data-theme="dark"] .crest.dark {{ display: block; }}
.eyebrow {{ font: 600 12px var(--body); letter-spacing: .22em; text-transform: uppercase; color: var(--muted); margin: 0 0 12px; }}
h1 {{ font: 400 clamp(40px, 6vw, 72px)/1.02 var(--serif); margin: 0 0 16px; letter-spacing: -.01em; text-wrap: balance; }}
.lede {{ max-width: 60ch; margin: 0; color: var(--muted); font-size: 16px; }}
main.wrap {{ padding-block: 40px 80px; display: grid; gap: 56px; }}
h2 {{ font: 600 12px var(--body); letter-spacing: .22em; text-transform: uppercase; margin: 0 0 18px; color: var(--muted); }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 520px), 1fr)); gap: 24px; }}
.card {{ background: var(--surface); border: 1px solid var(--line); display: flex; flex-direction: column; min-width: 0; }}
.stage {{ aspect-ratio: 16 / 11; display: grid; place-items: center; padding: 24px; max-width: 100%; }}
.stage-bone {{ background: var(--bone); }} .stage-sand {{ background: var(--sand); }}
.stage > svg {{ height: 100%; width: auto; max-width: 100%; }}
.pair {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; height: 100%; }}
.pair svg {{ width: 100%; height: 100%; }}
.keys {{ display: grid; grid-template-columns: 1fr 1fr; width: 100%; align-items: center; }}
.keys img {{ width: 100%; }}
.info {{ padding: 18px 22px 22px; display: grid; gap: 8px; }}
.row {{ display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }}
h3 {{ font: 400 28px/1.1 var(--serif); margin: 0; }}
.drop {{ font: 600 11px var(--body); letter-spacing: .18em; text-transform: uppercase; color: var(--muted); white-space: nowrap; }}
.info p {{ margin: 0; color: var(--muted); max-width: 62ch; }}
.info .files {{ font: 12px/1.6 ui-monospace, 'SF Mono', Menlo, monospace; color: var(--muted); opacity: .85; }}
.tiers {{ list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr)); gap: 1px; background: var(--line); border: 1px solid var(--line); }}
.tiers li {{ background: var(--surface); padding: 14px 16px; display: grid; gap: 2px; }}
.tiers .n {{ font: 900 40px/1 var(--ath); }}
.tiers .t {{ font: 800 15px var(--ath); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }}
.tiers li:last-child {{ background: var(--accent); color: #fff; grid-column: 1 / -1; grid-template-columns: auto 1fr; align-items: baseline; gap: 14px; }} .tiers li:last-child .t {{ color: #fff; opacity: .85; }}
.note {{ color: var(--muted); margin: 12px 0 0; max-width: 70ch; }}
.cols {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 24px; }}
.cols section {{ border-top: 2px solid var(--fg); padding-top: 14px; min-width: 0; }}
.cols h4 {{ font: 400 24px/1.15 var(--serif); margin: 0 0 8px; }}
.cols p, .cols li {{ color: var(--muted); margin: 0; }}
.cols ul {{ margin: 0; padding-left: 18px; display: grid; gap: 6px; }}
@media (max-width: 640px) {{ header.wrap {{ grid-template-columns: 1fr; }} .crest {{ width: 140px; }} }}
</style>
<header class="wrap">
  <div><img class="crest light" src="{crest_src}" alt="W Key Club crest"><img class="crest dark" src="{crest_dark}" alt=""></div>
  <div>
    <p class="eyebrow">Members' Collection · Drop 1</p>
    <h1>W Key Club, est. MMXXV</h1>
    <p class="lede">The site is called a club, so the merch dresses like one: a crest, club colors and a football kit. The game shows up only as in-jokes for people who play: the power-up as the shirt sponsor, achievement tiers as kit numbers, and “press W to continue” under the collar.</p>
  </div>
</header>
<main class="wrap">
  <section>
    <h2>The collection</h2>
    <div class="grid">{''.join(card(p) for p in PRODUCTS)}</div>
  </section>
  <section>
    <h2>Pick your tier</h2>
    <ul class="tiers">{tiers}</ul>
    <p class="note">Every achievement in the game is a kit back: name on top, W count as the number. There is one print file per tier. Sell them as variants of the Home Kit, and keep the purple Away Kit for Apotheosis only.</p>
  </section>
  <section class="cols">
    <section>
      <h4>What we borrowed</h4>
      <ul>
        <li>A real fashion genre instead of game art. Devolver did an athletic club, FlyQuest did Von Dutch, and G2 did Umbro football kits.</li>
        <li>Small marks on good blanks. 100 Thieves aimed for pieces that don't read as gaming merch.</li>
        <li>In-jokes that only players catch, the way Fangamer works.</li>
        <li>Limited drops. Drop 1 first, Away Kit later.</li>
      </ul>
    </section>
    <section>
      <h4>Blanks</h4>
      <ul>
        <li>Tee: Comfort Colors 1717 or another heavyweight, in bone.</li>
        <li>Hoodie: Cotton Heritage or Independent heavyweight, in forest.</li>
        <li>Kit: a polyester sports tee with a contrast V-neck, or a cut-and-sew all-over-print jersey.</li>
        <li>Cap: an unstructured dad hat, forest green.</li>
      </ul>
    </section>
    <section>
      <h4>Getting it live</h4>
      <p>Fourthwall is the fastest route: a free hosted store with print-on-demand that also makes custom keycaps. Use Printful with Shopify if you want the store on wkeyclub.com. Order a sample of everything before announcing.</p>
    </section>
  </section>
</main>"""

(OUT / "index.html").write_text(html)
print("wrote lookbook:", sum(f.stat().st_size for f in IMG.iterdir()) // 1024, "KB images")
