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
BLACK, ECRU, CHARCOAL = "#1A1A18", "#E6E1D3", "#2F2F2C"
DARKS = (BLACK, INK, CHARCOAL)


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



LONG = "M312 52 C360 70 420 80 500 80 C580 80 640 70 688 52 L860 110 C930 140 950 190 958 250 L990 940 L868 958 L815 400 L812 1060 C812 1080 800 1090 775 1092 L225 1092 C200 1090 188 1080 188 1060 L185 400 L132 958 L10 940 L42 250 C50 190 70 140 140 110 Z"


def crew(color, *layers):
    return tee(color, *layers).replace(TEE, LONG)


tee, hoodie, cap, crew = [(lambda f: (lambda *a, **k: uniq(f(*a, **k))))(f) for f in (tee, hoodie, cap, crew)]


def _light(svg):
    """Light garments need much softer shading than dark ones."""
    for k, v in (('opacity=".35"', 'opacity=".12"'), ('fill="#000" opacity=".12"', 'fill="#000" opacity=".04"'),
                 ('opacity=".18"', 'opacity=".06"'), ('opacity=".2"', 'opacity=".07"'), ('stroke-opacity=".3"', 'stroke-opacity=".12"'),
                 ('opacity="0.11"', 'opacity="0.03"'), ('opacity="0.099"', 'opacity="0.03"'), ('opacity="1.6"', 'opacity="0.45"')):
        svg = svg.replace(k, v)
    return svg


_hoodie = hoodie
def _is_light(hexc):
    n = int(hexc[1:], 16)
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 140


hoodie = lambda color, *a, **k: _light(_hoodie(color, *a, **k)) if _is_light(color) else _hoodie(color, *a, **k)
_cap = cap
cap = lambda color, *a, **k: _light(_cap(color, *a, **k)) if _is_light(color) else _cap(color, *a, **k)


COLORWAYS = [
    ("Black / Acid", "#1A1A18", "acid"), ("Black / Bone", "#1A1A18", "bone"), ("Bone / Ink", "#E6E1D3", "ink"),
    ("Acid / Ink", "#C6FF3D", "ink"), ("Cobalt / Bone", "#4B6BFF", "bone"), ("Bubble pink / Ink", "#F7A8D8", "ink"),
]


def club_card(name, garment, ink):
    f = f"club-stack-{ink}.png"
    return f'''<figure class="cw">
  <div class="g">{hoodie(garment, art(f"club-stack-{ink}", 365, 300, 270))}</div>
  <figcaption><span>{name}</span><code>{f}</code></figcaption>
</figure>'''


def photo(name, alt):
    return f'<img class="photo" src="{img(name, 1100)[0]}" alt="{alt}">'


def size(name):
    w, h = Image.open(PRINT / name).size
    return f"{w} × {h} px"


PIECES = [
    ("Online hoodie", "Heavyweight black hoodie. Online is embroidered small on the left chest in bone, with the status dot in the site's green. WKeyClub sits under the back collar.",
     hoodie(BLACK, art("online-chest", 590, 300, 92)), photo("detail-online", "Close-up of the Online embroidery"),
     [("online-chest.png", "left chest, 3 in"), ("nape-bone.png", "back neck, 2 in")], "Independent IND4000, black"),
    ("Offline hoodie", "The same hoodie in ecru, with Offline in ink thread and a grey dot. Sold as a pair with Online, or on its own.",
     hoodie(ECRU, art("offline-chest", 590, 300, 92)), photo("detail-offline", "Close-up of the Offline embroidery"),
     [("offline-chest.png", "left chest, 3 in"), ("nape-ink.png", "back neck, 2 in")], "Independent IND4000, bone"),
    ("Keycap tee", "Black heavyweight tee. The keycap is stitched tonal, black on black, so it only shows in the light.",
     tee(BLACK, art("keycap-tonal-black", 610, 222, 56)), photo("detail-keycap", "Close-up of the tonal keycap embroidery"),
     [("keycap-tonal-black.png", "left chest, 1.75 in"), ("nape-bone.png", "back neck, 2 in")], "Comfort Colors 1717, black"),
    ("Wordmark crewneck", "Charcoal crewneck with the keycap and KEYCLUB in ink thread, centred and small.",
     crew(CHARCOAL, art("lockup-tonal-charcoal", 436, 215, 128)), photo("detail-lockup", "Close-up of the KEYCLUB embroidery"),
     [("lockup-tonal-charcoal.png", "centre chest, 4 in, 3 in below the collar")], "Independent SS3000, charcoal"),
    ("Keycap cap", "Unstructured black cap with the keycap outline embroidered in bone on the front.",
     cap(BLACK, art("keycap-bone", 455, 285, 90)), None,
     [("keycap-bone.png", "front, 2 in")], "Yupoong 6245CM, black"),
    ("The W keycap", "The logo as an object: a cream keycap with a black W, rendered from the same model as the site's logo.",
     f'<img class="photo key" src="{img("keycap-cream", 1000)[0]}" alt="Cream W keycap">', None,
     [("keycap-cream.png", "product shot")], "Custom keycap"),
]


def piece(p, i):
    title, note, garment, close, files, blank = p
    rows = "".join(f'<li><code>{f}</code> {where}, {size(f)}</li>' for f, where in files)
    media = f'<div class="g">{garment}</div>' + (f'<div class="c">{close}</div>' if close else "")
    return f"""<article class="piece{' solo' if not close else ''}">
  <div class="media">{media}</div>
  <div class="text">
    <h2>{title}</h2>
    <p>{note}</p>
    <p class="blank">{blank}</p>
    <ul class="files">{rows}</ul>
  </div>
</article>"""


html = f"""<title>WKeyClub Merch</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;800&family=JetBrains+Mono:wght@400&display=swap">
<style>
/* Quiet lookbook: one piece per row, garment beside its embroidery close-up. Archivo only. */
:root {{
  color-scheme: light;
  --paper: #EEEBE3; --paper-2: #E5E1D6; --ink: #111110; --ink-2: #4a4842; --line: #d3cec1;
  --sans: 'Archivo', system-ui, sans-serif; --mono: 'JetBrains Mono', ui-monospace, monospace;
}}
body {{ background: var(--paper); color: var(--ink); font: 16px/1.6 var(--sans); }}
.wrap {{ max-width: 1200px; margin: 0 auto; padding-block: 64px 96px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}
header {{ display: flex; justify-content: space-between; align-items: end; gap: 24px; flex-wrap: wrap; padding-bottom: 28px; border-bottom: 1px solid var(--line); }}
h1 {{ font: 800 clamp(28px, 4vw, 40px)/1.05 var(--sans); letter-spacing: -0.03em; margin: 0; }}
header p {{ margin: 0; color: var(--ink-2); max-width: 46ch; }}
.piece {{ display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: 40px; align-items: center; padding-block: 56px; border-bottom: 1px solid var(--line); }}
.media {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }}
.piece.solo .media {{ grid-template-columns: 1fr; max-width: 62%; }}
.g, .c {{ aspect-ratio: 1 / 1; border-radius: 6px; overflow: hidden; background: var(--paper-2); display: grid; place-items: center; max-width: 100%; }}
.g svg {{ width: 88%; height: 88%; }}
.photo {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.photo.key {{ object-fit: contain; width: 80%; height: 80%; }}
h2 {{ font: 600 22px/1.2 var(--sans); letter-spacing: -0.01em; margin: 0 0 10px; }}
.text p {{ margin: 0 0 10px; color: var(--ink-2); max-width: 44ch; }}
.text .blank {{ color: var(--ink); font-weight: 500; font-size: 15px; }}
.files {{ list-style: none; margin: 14px 0 0; padding: 14px 0 0; border-top: 1px solid var(--line); display: grid; gap: 4px; font-size: 13px; color: var(--ink-2); }}
.files code {{ font: 12px var(--mono); color: var(--ink); }}
.club {{ padding-block: 48px; border-bottom: 1px solid var(--line); }}
.club-head {{ display: flex; justify-content: space-between; gap: 24px; flex-wrap: wrap; align-items: baseline; margin-bottom: 20px; }}
.club-head p {{ margin: 0; color: var(--ink-2); max-width: 52ch; }}
.cws, .extras {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 28px 16px; }}
.extras {{ margin-top: 28px; }}
.cw {{ margin: 0; min-width: 0; }}
.cw figcaption {{ display: flex; justify-content: space-between; gap: 12px; margin-top: 10px; font-weight: 500; font-size: 15px; }}
.cw code {{ font: 12px var(--mono); color: var(--ink-2); }}
h2.section {{ margin: 48px 0 0; }}
.notes {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 32px; padding-top: 48px; }}
.notes h3 {{ font: 600 16px var(--sans); margin: 0 0 8px; }}
.notes p {{ margin: 0; color: var(--ink-2); font-size: 15px; }}
@media (max-width: 820px) {{ .piece {{ grid-template-columns: 1fr; gap: 20px; padding-block: 36px; }} .piece.solo .media {{ max-width: 100%; }} }}
</style>
<div class="wrap">
  <header>
    <h1>WKeyClub</h1>
    <p>The club name is the logo: WKEY over CLUB, both lines set to the same width in Archivo at its narrowest. It runs on heavyweight hoodies in six colorways taken from the site's palette.</p>
  </header>
  <section class="club">
    <div class="club-head">
      <h2>Club hoodie</h2>
      <p>Centre chest, 10 in wide, about 3 in below the collar. DTG or puff print. One print file per ink color: acid, bone and ink.</p>
    </div>
    <div class="cws">{''.join(club_card(*c) for c in COLORWAYS)}</div>
    <div class="extras">
      <figure class="cw"><div class="g">{cap("#1A1A18", art("club-stack-acid", 440, 268, 120))}</div><figcaption><span>Club cap, Black / Acid</span><code>club-stack-acid.png</code></figcaption></figure>
      <figure class="cw"><div class="g">{tee("#E6E1D3", art("club-stack-ink", 390, 210, 220))}</div><figcaption><span>Club tee, Bone / Ink</span><code>club-stack-ink.png</code></figcaption></figure>
      <figure class="cw"><div class="g">{tee("#1A1A18", art("club-stack-acid", 390, 210, 220))}</div><figcaption><span>Club tee, Black / Acid</span><code>club-stack-acid.png</code></figcaption></figure>
    </div>
  </section>
  <h2 class="section">Essentials</h2>
  {''.join(piece(p, i) for i, p in enumerate(PIECES))}
  <section class="notes">
    <div><h3>Embroidery</h3><p>Every mark is under 4 inches and uses one or two thread colors. Tonal marks use thread one shade off the garment, so check the thread card before approving.</p></div>
    <div><h3>Where to sell</h3><p>Fourthwall handles print on demand, embroidery and custom keycaps with a free hosted shop. Printful works if the shop should live inside wkeyclub.com later.</p></div>
    <div><h3>Before launch</h3><p>Order one of each. Embroidery samples show what a screen can't: thread sheen, stitch density and how the tonal marks read in daylight.</p></div>
  </section>
</div>"""

(OUT / "index.html").write_text(html)
print("wrote lookbook:", sum(f.stat().st_size for f in IMG.iterdir()) // 1024, "KB images")
