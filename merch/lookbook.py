"""Builds merch/lookbook/ (index.html + img/) from merch/print/.

Usage: python3 merch/lookbook.py   (after node merch/build.mjs; needs Pillow)
"""
import re
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
PRINT, OUT = HERE / "print", HERE / "lookbook"
IMG = OUT / "img"
IMG.mkdir(parents=True, exist_ok=True)
for f in IMG.glob("*"):
    f.unlink()

INK, BONE, ACID = "#111110", "#F3F1EA", "#C6FF3D"
BLACK = "#161614"
DARKS = (BLACK, INK)


def img(name, width=900):
    im = Image.open(PRINT / f"{name}.png")
    im.thumbnail((width, width * 4))
    im.save(IMG / f"{name}.webp", "WEBP", quality=90, method=6)
    return f"img/{name}.webp", im.size


def art(name, x, y, w, width=900):
    src, (iw, ih) = img(name, width)
    return f'<image href="{src}" x="{x}" y="{y}" width="{w}" height="{w * ih / iw:.1f}"/>'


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
    dark = color in DARKS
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


def hoodie(color, *layers, back=False):
    if back:
        return hoodie_back(color, *layers)
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}<clipPath id="g"><path d="{HOODIE}"/></clipPath>'
        f'<path d="M300 84 C290 -20 710 -20 700 84 C680 150 600 175 500 178 C400 175 320 150 300 84 Z" fill="{color}"/>'
        f'<path d="M300 84 C290 -20 710 -20 700 84" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="4"/>'
        f'<path d="{HOODIE}" fill="{color}"/>'
        f'<g clip-path="url(#g)">{shade(color, True)}'
        f'<rect x="180" y="990" width="640" height="0" fill="#000"/></g>'
        f'<path d="M318 86 C340 200 430 250 500 262 C570 250 660 200 682 86 C640 150 560 175 500 178 C440 175 360 150 318 86 Z" fill="#000" opacity=".35"/>'
        f'<path d="M318 86 C340 200 430 250 500 262 M682 86 C660 200 570 250 500 262" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="5"/>'
        f'{"".join(layers)}'  # print sits on the chest; drawstrings hang over it
        f'<path d="M462 240 L452 440 M538 240 L548 440" stroke="#EDEAE0" stroke-width="9" stroke-linecap="round"/>'
        f'<rect x="444" y="436" width="16" height="34" rx="4" fill="#cfc7b4"/><rect x="540" y="436" width="16" height="34" rx="4" fill="#cfc7b4"/>'
        f'<path d="M300 700 L700 700 L760 950 L240 950 Z" fill="#000" opacity=".12"/>'
        f'<path d="M300 700 L700 700 L760 950 L240 950 Z" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="4"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="{color}"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="#000" opacity=".18"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="{color}"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="#000" opacity=".2"/>'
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


def hoodie_back(color, *layers):
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}<clipPath id="g"><path d="{HOODIE}"/></clipPath>'
        f'<path d="{HOODIE}" fill="{color}"/><g clip-path="url(#g)">{shade(color, color in DARKS)}</g>'
        f'<path d="M318 84 C300 300 700 300 682 84 C600 110 400 110 318 84 Z" fill="{color}"/>'
        f'<path d="M318 84 C300 300 700 300 682 84 C600 110 400 110 318 84 Z" fill="#000" opacity=".14"/>'
        f'<path d="M500 96 L500 286" stroke="#000" stroke-opacity=".25" stroke-width="4"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="{color}"/>'
        f'<path d="M188 990 L812 990 L812 1070 C812 1080 805 1086 795 1086 L205 1086 C195 1086 188 1080 188 1070 Z" fill="#000" opacity=".18"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="{color}"/>'
        f'<path d="M10 940 L132 958 L136 1040 L18 1030 Z M990 940 L868 958 L864 1040 L982 1030 Z" fill="#000" opacity=".2"/>'
        f'{"".join(layers)}<path d="{HOODIE}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/></svg>'
    )


def beanie(color, *layers):
    ribs = "".join(f'<path d="M{x} 640 L{x} 860" stroke="#000" stroke-opacity=".22" stroke-width="5"/>' for x in range(215, 800, 26))
    return (
        f'<svg viewBox="0 0 1000 1120" role="img">{DEFS}'
        f'<path d="M210 660 C200 330 330 190 500 190 C670 190 800 330 790 660 Z" fill="{color}"/>'
        f'<path d="M210 660 C200 330 330 190 500 190 C670 190 800 330 790 660 Z" fill="#fff" opacity=".04"/>'
        f'<path d="M190 630 L810 630 C826 630 832 640 832 656 L832 846 C832 862 824 872 806 872 L194 872 C176 872 168 862 168 846 L168 656 C168 640 174 630 190 630 Z" fill="{color}"/>'
        f'{ribs}<path d="M168 660 L832 660" stroke="#000" stroke-opacity=".3" stroke-width="4"/>'
        f'<rect x="168" y="630" width="664" height="242" rx="26" fill="#000" opacity=".12"/>'
        f'{"".join(layers)}</svg>'
    )


def flat(src_name, bg_name=None):
    s, _ = img(src_name, 900)
    return f'<img class="flat" src="{s}" alt="">'


tee, hoodie, cap, beanie = (lambda f: (lambda *a, **k: uniq(f(*a, **k))))(tee), (lambda f: (lambda *a, **k: uniq(f(*a, **k))))(hoodie), (lambda f: (lambda *a, **k: uniq(f(*a, **k))))(cap), (lambda f: (lambda *a, **k: uniq(f(*a, **k))))(beanie)

PRODUCTS = [
    ("Logo hoodie", "Heavyweight hoodie in neon green with the KEYCLUB wordmark across the chest, black on green like the homepage.",
     hoodie(ACID, art("wordmark-ink", 300, 300, 400)), [("wordmark-ink.png", "chest, 11 in wide")], "stage-a"),
    ("Logo tee", "Black heavyweight tee with the same wordmark in bone.",
     tee(BLACK, art("wordmark-bone", 300, 250, 400)), [("wordmark-bone.png", "chest, 11 in wide")], "stage-b"),
    ("Be right back hoodie", "The BRB screen as a hoodie. Under the back collar it says what the screen footer says.",
     pair(hoodie(BLACK, art("brb-front", 300, 300, 400)), hoodie(BLACK, art("brb-back", 410, 300, 180), back=True)),
     [("brb-front.png", "chest, 11 in wide"), ("brb-back.png", "back neck, 3.5 in")], "stage-a"),
    ("Online hoodie", "Black hoodie with a green status dot and Online across the chest. Pairs with the Offline beanie.",
     hoodie(BLACK, art("online-front", 310, 290, 380)), [("online-front.png", "chest, 10 in wide")], "stage-b"),
    ("Starting soon tee", "Bone tee with the Starting Soon screen, countdown card included.",
     tee(BONE, art("starting-soon", 300, 230, 400)), [("starting-soon.png", "front, 11 in wide")], "stage-b"),
    ("Offline beanie", "Black rib beanie. Grey status dot and Offline, embroidered on the cuff.",
     beanie(BLACK, art("offline-beanie", 370, 700, 260)), [("offline-beanie.png", "cuff, 4 in embroidery")], "stage-a"),
    ("Keycap cap", "Black dad hat with the keycap embroidered flat on the front panel.",
     cap(BLACK, art("hat-keycap", 430, 280, 140)), [("hat-keycap.png", "front, 2.25 in embroidery")], "stage-b"),
    ("The W keycap", "The logo as a real keycap, in cream and in green.",
     f'<div class="keys"><img src="{img("keycap-cream", 800)[0]}" alt="Cream W keycap"><img src="{img("keycap-acid", 800)[0]}" alt="Green W keycap"></div>',
     [("keycap-cream.png", "product shot"), ("keycap-acid.png", "product shot")], "stage-a"),
    ("Keycap sticker", "Die-cut vinyl sticker of the 3D keycap.",
     f'<img class="sticker" src="{img("sticker", 800)[0]}" alt="Keycap sticker">', [("sticker.png", "4 in, white edge is the cut line")], "stage-b"),
]


def size(name):
    w, h = Image.open(PRINT / name).size
    return f"{w} × {h}"


def card(p):
    title, note, stage, files, cls = p
    rows = "".join(f'<li><code>{f}</code> <span>{where}, {size(f)} px</span></li>' for f, where in files)
    return f"""<article class="card">
  <div class="stage {cls}">{stage}</div>
  <h3>{title}</h3>
  <p>{note}</p>
  <ul class="files">{rows}</ul>
</article>"""


html = f"""<title>WKeyClub Merch</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800&family=JetBrains+Mono:wght@400&display=swap">
<style>
/* Follows the site's docs/DESIGN.md: products lead, one typeface (Archivo), sentence case, dark ink, no decoration. */
:root {{
  color-scheme: dark;
  --ink: #111110; --ink-2: #181816; --ink-3: #20201d; --line: #2f2f2a;
  --bone: #f3f1ea; --bone-2: #d3d0c6; --mute: #a29f94;
  --sans: 'Archivo', system-ui, sans-serif; --mono: 'JetBrains Mono', ui-monospace, monospace;
}}
body {{ background: var(--ink); color: var(--bone); font: 16px/1.55 var(--sans); }}
.wrap {{ max-width: 1240px; margin: 0 auto; padding-block: 40px 88px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}
.top {{ display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: end; padding-bottom: 32px; border-bottom: 1px solid var(--line); }}
.top img {{ width: 100%; max-width: 560px; }}
h1 {{ font: 800 clamp(34px, 5vw, 56px)/1.02 var(--sans); letter-spacing: -0.035em; margin: 0 0 14px; text-wrap: balance; }}
.lede {{ margin: 0; color: var(--bone-2); max-width: 56ch; font-size: 17px; }}
h2 {{ font: 800 28px/1.1 var(--sans); letter-spacing: -0.02em; margin: 56px 0 20px; }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 40px 24px; }}
.card {{ min-width: 0; display: grid; gap: 6px; align-content: start; }}
.stage {{ aspect-ratio: 1 / 1; border-radius: 6px; display: grid; place-items: center; padding: 20px; max-width: 100%; overflow: hidden; }}
.stage-a {{ background: #e8e5dc; }} .stage-b {{ background: #d9d5c9; }}
.stage > svg {{ width: 100%; height: 100%; }}
.pair {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; height: 100%; }}
.pair svg {{ width: 100%; height: 100%; }}
.keys {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; align-items: center; }}
.keys img, .sticker {{ width: 100%; }}
.sticker {{ max-width: 78%; filter: drop-shadow(0 10px 16px rgba(0,0,0,.18)); }}
h3 {{ font: 600 18px/1.3 var(--sans); margin: 10px 0 0; }}
.card p {{ margin: 0; color: var(--bone-2); font-size: 15px; }}
.files {{ list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 2px; font-size: 13px; color: var(--mute); }}
.files code {{ font: 12px var(--mono); color: var(--bone-2); }}
.cols {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 32px; }}
.cols h3 {{ margin: 0 0 8px; }}
.cols p, .cols li {{ color: var(--bone-2); margin: 0; font-size: 15px; }}
.cols ul {{ margin: 0; padding-left: 18px; display: grid; gap: 6px; }}
@media (max-width: 700px) {{ .top {{ grid-template-columns: 1fr; }} }}
</style>
<div class="wrap">
  <header class="top">
    <div>
      <h1>WKeyClub merch</h1>
      <p class="lede">Nine pieces for streamers, using the site's logo, colors and type. The keycap is rendered from the same 3D model as the logo on the site. The text pieces are the stream screens people already buy here: Be right back, Starting soon, Online and Offline.</p>
    </div>
    <img src="{img('wordmark-bone', 1100)[0]}" alt="KEYCLUB wordmark with the W keycap">
  </header>

  <h2>Pieces</h2>
  <div class="grid">{''.join(card(p) for p in PRODUCTS)}</div>

  <h2>Making them</h2>
  <div class="cols">
    <section>
      <h3>Blanks</h3>
      <ul>
        <li>Hoodies: Independent IND4000 or Cotton Heritage M2580. The green one is safety green or neon lime. Match it to #C6FF3D on a sample.</li>
        <li>Tees: Comfort Colors 1717 in black and ivory.</li>
        <li>Beanie: Yupoong 1501KC cuffed beanie, black.</li>
        <li>Cap: Yupoong 6245CM dad hat, black.</li>
      </ul>
    </section>
    <section>
      <h3>Where to sell</h3>
      <p>Fourthwall is the quickest. It's a free hosted shop with print on demand, embroidery and custom keycaps, and it handles payment and shipping. Printful with Stripe or Shopify works if you want the shop inside wkeyclub.com later.</p>
    </section>
    <section>
      <h3>Before launch</h3>
      <p>Order one of each and check two things: the neon green against the site's green, and the small text under the hoodie collar.</p>
    </section>
  </div>
</div>"""

(OUT / "index.html").write_text(html)
print("wrote lookbook:", sum(f.stat().st_size for f in IMG.iterdir()) // 1024, "KB images")
