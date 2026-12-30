#!/usr/bin/env python3
"""Generate 100 unique, vibrant SVG game cover illustrations for Tiranga Play."""
import os
import math

OUT_DIR = "/home/antigravity/tiranga-play-100/assets/cards"
os.makedirs(OUT_DIR, exist_ok=True)

# (id, slug, theme_group, c1, c2, accent, badge_label, glyph_type)
PALETTES = [
    ("#142b7a", "#3d7bff", "#ffc247"),
    ("#2a1668", "#7b4dff", "#ff8a1f"),
    ("#0d4f43", "#12b76a", "#ffc247"),
    ("#6b1422", "#f04438", "#ffc247"),
    ("#5a2705", "#ff8a1f", "#fff2a6"),
    ("#102f68", "#1d9bf0", "#7ef9ff"),
    ("#3c155e", "#8b5cf6", "#ff77c8"),
    ("#1c2754", "#4a6cf7", "#38e89e"),
    ("#4d173c", "#d946ef", "#ffc247"),
    ("#16395c", "#0ea5e9", "#ff8a1f"),
]

# 100 games: (num, glyph, short_tag, pal_idx)
GAMES = [
    # Lottery 1-9
    (1, "spheres", "30S", 0), (2, "spheres", "1M", 1), (3, "spheres", "3M", 2), (4, "spheres", "5M", 3),
    (5, "hash", "TRX", 5), (6, "video", "LIVE", 6), (7, "dice3", "K3", 2), (8, "reels5d", "5D", 4), (9, "moto", "RACE", 3),
    # Original 10-30
    (10, "plane", "CRASH", 3), (11, "plane", "PRO", 1), (12, "plane", "FLY", 5),
    (13, "chicken", "ROAD", 4), (14, "chicken", "RD 2", 2),
    (15, "mines", "5x5", 0), (16, "mines", "PRO", 6), (17, "mines", "TURBO", 3),
    (18, "vortex", "BARS", 1), (19, "plinko", "1000x", 5), (20, "limbo", "TARGET", 7),
    (21, "keno", "80", 0), (22, "keno", "EXTRA", 6), (23, "tower", "9 LVL", 4),
    (24, "dice1", "0-100", 2), (25, "cards", "HI-LO", 8), (26, "wheel", "54 SEG", 1),
    (27, "rocket", "X", 3), (28, "goal", "WAVE", 2), (29, "cricket", "CRASH", 0), (30, "horse", "RACE", 4),
    # Casino 31-50
    (31, "wheel", "BONUS", 6), (32, "dt", "D/T", 3), (33, "cards", "AB", 4), (34, "cards", "SUP", 1),
    (35, "dice3", "SICBO", 2), (36, "roulette", "EU", 2), (37, "roulette", "US", 3),
    (38, "roulette", "AUTO", 0), (39, "roulette", "MINI", 6), (40, "bj", "21", 2),
    (41, "cards", "FAST", 5), (42, "cards", "BACC", 0), (43, "teen", "3P", 4), (44, "teen", "20-20", 8),
    (45, "cards", "STUD", 1), (46, "cards", "HOLDEM", 7), (47, "poker", "VP", 5),
    (48, "dice2", "7 UP", 3), (49, "crown", "JM", 4), (50, "cards", "AAA", 6),
    # Slots 51-80
    (51, "gem", "GEMS", 4), (52, "gem", "GEMS 2", 1), (53, "gem", "GEMS 3", 5), (54, "coin", "MONEY", 2),
    (55, "ace", "ACE", 3), (56, "ace", "ACE 2", 6), (57, "crown", "EMPIRE", 4), (58, "seven", "777", 3),
    (59, "ox", "OX", 4), (60, "lotus", "GOLD", 6), (61, "rabbit", "FORT", 8), (62, "tiger", "TIGER", 4),
    (63, "tile", "MJ", 2), (64, "skull", "WILD", 3), (65, "candy", "SWEET", 8), (66, "cat", "NEKO", 4),
    (67, "temple", "AZTEC", 2), (68, "coin", "MOUSE", 4), (69, "dragon", "HATCH", 3), (70, "rocket", "SPX", 5),
    (71, "seven", "MEGA", 1), (72, "btc", "CRYPTO", 4), (73, "crown", "QUEEN", 8), (74, "tiger", "KING", 2),
    (75, "lamp", "MAGIC", 6), (76, "chilli", "HOT", 3), (77, "dragon", "EMPR", 4), (78, "coin", "FA x3", 3),
    (79, "crown", "BAO", 0), (80, "bolt", "ZEUS", 1),
    # Fishing 81-88
    (81, "fish", "ROYAL", 5), (82, "fish", "STAR", 0), (83, "bomb", "BOMB", 3), (84, "dragon", "FISH", 4),
    (85, "fish", "PARA", 2), (86, "shark", "JP", 5), (87, "shark", "KING", 1), (88, "fish", "MEGA", 7),
    # Rummy & Cards 89-95
    (89, "rummy", "PLAY", 0), (90, "rummy", "PTS", 2), (91, "rummy", "POOL", 6), (92, "ace", "CALL", 1),
    (93, "ludo", "LUDO", 4), (94, "dice3", "DIC", 3), (95, "plinko", "DROP", 5),
    # Sports 96-100
    (96, "cricket", "LIVE", 0), (97, "football", "GOAL", 2), (98, "tennis", "ACE", 7),
    (99, "kabaddi", "PRO", 4), (100, "horse", "LIVE", 3),
]

def bg_pattern(gid, c1, c2, accent):
    angle = (gid * 29) % 360
    cx = 25 + (gid * 17) % 55
    cy = 22 + (gid * 13) % 40
    lines = []
    for i in range(6):
        r = 45 + i * 24
        lines.append(f'<circle cx="150" cy="185" r="{r}" fill="none" stroke="{accent}" stroke-opacity="0.09" stroke-width="1.5"/>')
    sparkles = []
    for i in range(10):
        sx = (gid * 53 + i * 71) % 270 + 15
        sy = (gid * 37 + i * 43) % 300 + 20
        sr = 1.5 + (i % 3) * 0.9
        sparkles.append(f'<circle cx="{sx}" cy="{sy}" r="{sr}" fill="#ffffff" opacity="{0.25 + (i % 4) * 0.14:.2f}"/>')
    return f'''
  <defs>
    <linearGradient id="bg{gid}" x1="0" y1="0" x2="1" y2="1" gradientTransform="rotate({angle} 0.5 0.5)">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <radialGradient id="gl{gid}" cx="{cx}%" cy="{cy}%" r="65%">
      <stop offset="0%" stop-color="{accent}" stop-opacity="0.52"/>
      <stop offset="55%" stop-color="{c2}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#060d24" stop-opacity="0.5"/>
    </radialGradient>
    <linearGradient id="gold{gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="50%" stop-color="#ffc247"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
  </defs>
  <rect width="300" height="430" fill="url(#bg{gid})"/>
  <rect width="300" height="430" fill="url(#gl{gid})"/>
  <rect x="0" y="0" width="300" height="430" fill="#060d24" opacity="0.22"/>
  {"".join(lines)}
  {"".join(sparkles)}
'''

def glyph_svg(gtype, gid, accent):
    g = f"url(#gold{gid})"
    if gtype == "spheres":
        return f'''
        <ellipse cx="150" cy="210" rx="108" ry="30" fill="none" stroke="{g}" stroke-width="8" transform="rotate(-14 150 210)" opacity="0.9"/>
        <circle cx="105" cy="185" r="46" fill="#12b76a" stroke="#b9ffd8" stroke-width="3"/>
        <circle cx="92" cy="168" r="14" fill="#fff" opacity="0.38"/>
        <circle cx="195" cy="175" r="44" fill="#f04438" stroke="#ffc0ba" stroke-width="3"/>
        <circle cx="182" cy="158" r="13" fill="#fff" opacity="0.38"/>
        <circle cx="152" cy="222" r="48" fill="#8b5cf6" stroke="#e2d4ff" stroke-width="3"/>
        <circle cx="137" cy="204" r="14" fill="#fff" opacity="0.4"/>'''
    if gtype == "hash":
        return f'''
        <polygon points="150,95 235,145 235,245 150,295 65,245 65,145" fill="#0b1533" fill-opacity="0.7" stroke="{g}" stroke-width="6"/>
        <path d="M122 145 L108 245 M188 145 L174 245 M96 175 L208 175 M90 215 L202 215" stroke="#38e8ff" stroke-width="11" stroke-linecap="round"/>'''
    if gtype == "video":
        return f'''
        <rect x="64" y="130" width="172" height="128" rx="22" fill="#0b1533" stroke="{g}" stroke-width="6"/>
        <circle cx="150" cy="194" r="36" fill="#8b5cf6" opacity="0.9"/>
        <polygon points="140,174 176,194 140,214" fill="#ffffff"/>
        <circle cx="92" cy="154" r="7" fill="#f04438"/>'''
    if gtype in ("dice3", "dice2", "dice1"):
        def die(x, y, s, rot):
            return f'''<g transform="translate({x},{y}) rotate({rot})">
              <rect x="{-s//2}" y="{-s//2}" width="{s}" height="{s}" rx="14" fill="#f5f7ff" stroke="{g}" stroke-width="4"/>
              <circle cx="{-s//4}" cy="{-s//4}" r="6" fill="#f04438"/>
              <circle cx="{s//4}" cy="{s//4}" r="6" fill="#f04438"/>
              <circle cx="0" cy="0" r="6" fill="#16224f"/>
            </g>'''
        if gtype == "dice1":
            return die(150, 196, 108, -12)
        if gtype == "dice2":
            return die(112, 185, 86, -16) + die(190, 212, 86, 14)
        return die(150, 148, 74, -10) + die(100, 224, 74, -18) + die(202, 224, 74, 15)
    if gtype == "reels5d":
        boxes = "".join(f'<rect x="{52 + i*40}" y="148" width="36" height="96" rx="8" fill="#0b1533" stroke="{g}" stroke-width="3"/><text x="{70+i*40}" y="207" text-anchor="middle" fill="#ffc247" font-family="Inter,sans-serif" font-size="30" font-weight="900">{(i*3+5)%10}</text>' for i in range(5))
        return boxes
    if gtype == "moto":
        return f'''
        <path d="M40 245 Q150 190 260 245" fill="none" stroke="{accent}" stroke-width="5" stroke-dasharray="10 8" opacity="0.6"/>
        <circle cx="96" cy="222" r="28" fill="#0b1533" stroke="#eaf0ff" stroke-width="7"/>
        <circle cx="206" cy="222" r="28" fill="#0b1533" stroke="#eaf0ff" stroke-width="7"/>
        <path d="M96 222 L138 164 L196 172 L206 222 M138 164 L118 148 M182 146 L210 158" stroke="#ff8a1f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <circle cx="152" cy="134" r="16" fill="#ffc247"/>'''
    if gtype in ("plane", "rocket"):
        return f'''
        <path d="M40 278 Q128 242 216 112" fill="none" stroke="#ff8a1f" stroke-width="10" stroke-linecap="round"/>
        <path d="M40 278 Q128 242 216 112 L216 278 Z" fill="#f04438" opacity="0.28"/>
        <g transform="translate(206,120) rotate(-32)">
          <path d="M-42 0 L18 -14 L46 0 L18 14 Z" fill="#eaf0ff" stroke="#ff8a1f" stroke-width="3"/>
          <path d="M-10 -6 L-28 -34 L-4 -26 Z" fill="#f04438"/>
          <path d="M-10 6 L-28 34 L-4 26 Z" fill="#f04438"/>
        </g>'''
    if gtype == "chicken":
        return f'''
        <rect x="64" y="238" width="172" height="22" rx="11" fill="#1b2a5e" stroke="{g}" stroke-width="3"/>
        <ellipse cx="150" cy="196" rx="52" ry="58" fill="#ffffff" stroke="#ffc247" stroke-width="4"/>
        <path d="M132 136 Q142 110 152 132 Q164 106 172 136" fill="#f04438"/>
        <circle cx="136" cy="178" r="7" fill="#0b1533"/>
        <circle cx="164" cy="178" r="7" fill="#0b1533"/>
        <polygon points="150,186 138,200 162,200" fill="#ff8a1f"/>
        <circle cx="136" cy="178" r="14" fill="none" stroke="#3d7bff" stroke-width="4"/>
        <circle cx="164" cy="178" r="14" fill="none" stroke="#3d7bff" stroke-width="4"/>'''
    if gtype == "mines":
        cells = []
        for r in range(3):
            for c in range(3):
                x, y = 78 + c*52, 128 + r*52
                if (r, c) == (1, 1):
                    cells.append(f'<rect x="{x}" y="{y}" width="44" height="44" rx="10" fill="#f04438" stroke="#fff" stroke-width="2"/><circle cx="{x+22}" cy="{y+24}" r="12" fill="#0b1533"/>')
                elif (r + c) % 2 == 0:
                    cells.append(f'<rect x="{x}" y="{y}" width="44" height="44" rx="10" fill="#12b76a" stroke="#a6ffd0" stroke-width="2"/><polygon points="{x+22},{y+10} {x+27},{y+22} {x+22},{y+34} {x+17},{y+22}" fill="#ffc247"/>')
                else:
                    cells.append(f'<rect x="{x}" y="{y}" width="44" height="44" rx="10" fill="#1b2a5e" stroke="#4a7dff" stroke-width="2"/>')
        return "".join(cells)
    if gtype == "vortex":
        return f'''
        <circle cx="150" cy="196" r="82" fill="none" stroke="#f04438" stroke-width="14" stroke-dasharray="140 40"/>
        <circle cx="150" cy="196" r="60" fill="none" stroke="#12b76a" stroke-width="14" stroke-dasharray="120 40" transform="rotate(90 150 196)"/>
        <circle cx="150" cy="196" r="38" fill="none" stroke="#3d7bff" stroke-width="14" stroke-dasharray="90 30" transform="rotate(180 150 196)"/>
        <circle cx="150" cy="196" r="18" fill="#ffc247"/>'''
    if gtype == "plinko":
        pegs = []
        for row in range(5):
            for col in range(row + 1):
                px = 150 + (col - row/2) * 34
                py = 112 + row * 34
                pegs.append(f'<circle cx="{px}" cy="{py}" r="6" fill="#eaf0ff"/>')
        pegs.append(f'<circle cx="150" cy="196" r="14" fill="#ff8a1f" stroke="#fff" stroke-width="3"/>')
        buckets = "".join(f'<rect x="{64 + i*35}" y="274" width="30" height="22" rx="6" fill="{"#f04438" if i in (0,4) else "#ff8a1f" if i in (1,3) else "#12b76a"}"/>' for i in range(5))
        return "".join(pegs) + buckets
    if gtype == "limbo":
        return f'''
        <path d="M56 260 L118 228 L164 178 L244 106" fill="none" stroke="#12b76a" stroke-width="12" stroke-linecap="round"/>
        <circle cx="244" cy="106" r="14" fill="#ffc247" stroke="#fff" stroke-width="3"/>
        <text x="150" y="218" text-anchor="middle" fill="#eaf0ff" font-family="Inter,sans-serif" font-size="44" font-weight="900">97×</text>'''
    if gtype == "keno":
        balls = []
        for i in range(6):
            bx = 96 + (i % 3) * 54
            by = 158 + (i // 3) * 68
            balls.append(f'<circle cx="{bx}" cy="{by}" r="24" fill="{"#ff8a1f" if i%2 else "#3d7bff"}" stroke="#fff" stroke-width="3"/><text x="{bx}" y="{by+8}" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-size="20" font-weight="800">{[7,19,34,48,62,77][i]}</text>')
        return "".join(balls)
    if gtype == "tower":
        blocks = []
        for i in range(5):
            y = 114 + i * 34
            w = 96 + i * 18
            blocks.append(f'<rect x="{150 - w//2}" y="{y}" width="{w}" height="26" rx="7" fill="{"#12b76a" if i==2 else "#1b2a5e"}" stroke="{g}" stroke-width="2.5"/>')
        return "".join(blocks)
    if gtype in ("wheel", "roulette"):
        segs = []
        cols = ["#f04438", "#12b76a", "#8b5cf6", "#ff8a1f", "#3d7bff", "#ffc247"]
        for i in range(12):
            a1 = math.radians(i * 30)
            a2 = math.radians((i + 1) * 30)
            x1, y1 = 150 + 82*math.cos(a1), 196 + 82*math.sin(a1)
            x2, y2 = 150 + 82*math.cos(a2), 196 + 82*math.sin(a2)
            col = "#0b1533" if (gtype == "roulette" and i % 2 == 0) else ("#f04438" if gtype == "roulette" else cols[i % 6])
            segs.append(f'<path d="M150,196 L{x1:.1f},{y1:.1f} A82,82 0 0,1 {x2:.1f},{y2:.1f} Z" fill="{col}" stroke="#fff" stroke-width="1.5"/>')
        return f'<circle cx="150" cy="196" r="90" fill="{g}"/>{"".join(segs)}<circle cx="150" cy="196" r="24" fill="#101c44" stroke="{g}" stroke-width="5"/><polygon points="150,98 138,124 162,124" fill="#ffc247"/>'
    if gtype in ("cards", "bj", "teen", "poker", "rummy", "ace"):
        sym = "A" if gtype in ("ace", "bj") else ("♥" if gtype == "teen" else "♠")
        return f'''
        <g transform="translate(126,202) rotate(-14)"><rect x="-42" y="-62" width="84" height="124" rx="12" fill="#f5f7ff" stroke="{g}" stroke-width="4"/><text x="0" y="14" text-anchor="middle" fill="#f04438" font-family="Inter,sans-serif" font-size="44" font-weight="900">K</text></g>
        <g transform="translate(172,192) rotate(12)"><rect x="-42" y="-62" width="84" height="124" rx="12" fill="#ffffff" stroke="{g}" stroke-width="4"/><text x="0" y="16" text-anchor="middle" fill="#16224f" font-family="Inter,sans-serif" font-size="46" font-weight="900">{sym}</text></g>'''
    if gtype == "dt":
        return f'''
        <circle cx="106" cy="196" r="54" fill="#f04438" stroke="#ffc247" stroke-width="5"/>
        <text x="106" y="210" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-size="42" font-weight="900">D</text>
        <circle cx="194" cy="196" r="54" fill="#ff8a1f" stroke="#ffc247" stroke-width="5"/>
        <text x="194" y="210" text-anchor="middle" fill="#0b1533" font-family="Inter,sans-serif" font-size="42" font-weight="900">T</text>'''
    if gtype in ("gem", "btc", "coin"):
        if gtype == "coin":
            return f'<circle cx="150" cy="196" r="76" fill="{g}" stroke="#fff" stroke-width="5"/><circle cx="150" cy="196" r="56" fill="none" stroke="#b45309" stroke-width="5"/><text x="150" y="216" text-anchor="middle" fill="#78350f" font-family="Inter,sans-serif" font-size="58" font-weight="900">₹</text>'
        if gtype == "btc":
            return f'<circle cx="150" cy="196" r="76" fill="{g}" stroke="#fff" stroke-width="5"/><text x="150" y="218" text-anchor="middle" fill="#0b1533" font-family="Inter,sans-serif" font-size="62" font-weight="900">₿</text>'
        return f'''
        <polygon points="150,104 228,162 198,274 102,274 72,162" fill="#ff8a1f" stroke="#fff7c2" stroke-width="5"/>
        <polygon points="150,104 196,162 150,274 104,162" fill="#ffc247" opacity="0.72"/>
        <polygon points="150,104 196,162 150,178 104,162" fill="#fff" opacity="0.45"/>'''
    if gtype == "seven":
        return f'''
        <rect x="46" y="138" width="208" height="116" rx="18" fill="#0b1533" stroke="{g}" stroke-width="6"/>
        <text x="150" y="220" text-anchor="middle" fill="{g}" font-family="Inter,sans-serif" font-size="76" font-weight="900" letter-spacing="4">777</text>'''
    if gtype in ("crown", "lamp", "temple", "lotus", "ox", "rabbit", "tiger", "cat", "dragon", "skull", "candy", "chilli", "tile", "bolt"):
        labels = {"crown": "👑", "lamp": "✦", "temple": "▲", "lotus": "✿", "ox": "OX", "rabbit": "★", "tiger": "🐯", "cat": "✦", "dragon": "龍", "skull": "☠", "candy": "●", "chilli": "🔥", "tile": "中", "bolt": "⚡"}
        ch = labels[gtype]
        fs = 88 if len(ch) == 1 else 60
        return f'''
        <circle cx="150" cy="196" r="78" fill="#0b1533" fill-opacity="0.55" stroke="{g}" stroke-width="7"/>
        <text x="150" y="226" text-anchor="middle" fill="{g}" font-family="Inter,Segoe UI Symbol,sans-serif" font-size="{fs}" font-weight="900">{ch}</text>'''
    if gtype in ("fish", "shark", "bomb"):
        if gtype == "bomb":
            return f'<circle cx="150" cy="212" r="64" fill="#0b1533" stroke="#ff8a1f" stroke-width="6"/><path d="M180 156 Q204 118 228 134" fill="none" stroke="#ffc247" stroke-width="8" stroke-linecap="round"/><circle cx="228" cy="134" r="14" fill="#f04438"/>'
        return f'''
        <polygon points="74,196 34,154 34,238" fill="#ff8a1f"/>
        <ellipse cx="154" cy="196" rx="76" ry="48" fill="{g}" stroke="#ffffff" stroke-width="4"/>
        <circle cx="196" cy="184" r="10" fill="#0b1533"/>
        <circle cx="199" cy="181" r="3.5" fill="#ffffff"/>
        <path d="M126 150 Q150 112 182 150" fill="#38e8ff"/>'''
    if gtype == "ludo":
        return f'''
        <rect x="82" y="128" width="136" height="136" rx="18" fill="#f5f7ff" stroke="{g}" stroke-width="5"/>
        <rect x="92" y="138" width="52" height="52" rx="8" fill="#f04438"/>
        <rect x="156" y="138" width="52" height="52" rx="8" fill="#12b76a"/>
        <rect x="92" y="202" width="52" height="52" rx="8" fill="#3d7bff"/>
        <rect x="156" y="202" width="52" height="52" rx="8" fill="#ffc247"/>'''
    if gtype in ("cricket", "football", "tennis", "kabaddi", "goal", "horse"):
        if gtype == "football" or gtype == "goal":
            return f'<circle cx="150" cy="196" r="70" fill="#ffffff" stroke="#0b1533" stroke-width="5"/><polygon points="150,152 186,178 172,220 128,220 114,178" fill="#0b1533"/>'
        if gtype == "tennis":
            return f'<circle cx="150" cy="196" r="68" fill="#a3e635" stroke="#fff" stroke-width="4"/><path d="M96 156 Q150 196 96 236 M204 156 Q150 196 204 236" fill="none" stroke="#fff" stroke-width="8"/>'
        if gtype == "cricket":
            return f'<rect x="128" y="108" width="38" height="122" rx="8" transform="rotate(28 147 169)" fill="{g}" stroke="#78350f" stroke-width="4"/><circle cx="192" cy="232" r="26" fill="#f04438" stroke="#fff" stroke-width="3"/>'
        if gtype == "horse":
            return f'<circle cx="150" cy="196" r="74" fill="#0b1533" fill-opacity="0.6" stroke="{g}" stroke-width="6"/><path d="M116 244 L126 168 L162 128 L194 148 L174 176 L192 244 Z" fill="{g}"/>'
        return f'<circle cx="150" cy="196" r="74" fill="#0b1533" fill-opacity="0.6" stroke="{g}" stroke-width="6"/><text x="150" y="218" text-anchor="middle" fill="{g}" font-family="Inter,sans-serif" font-size="44" font-weight="900">PRO</text>'
    return f'<circle cx="150" cy="196" r="70" fill="{g}"/>'

for gid, gtype, tag, pidx in GAMES:
    c1, c2, accent = PALETTES[pidx % len(PALETTES)]
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 430" width="300" height="430">
  {bg_pattern(gid, c1, c2, accent)}
  <g>{glyph_svg(gtype, gid, accent)}</g>
</svg>'''
    with open(os.path.join(OUT_DIR, f"g{gid:03d}.svg"), "w", encoding="utf-8") as fh:
        fh.write(svg)

print(f"Generated {len(GAMES)} SVG game cards in {OUT_DIR}")
