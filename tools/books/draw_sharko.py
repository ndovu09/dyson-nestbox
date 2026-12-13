#!/usr/bin/env python3
"""The pictures for "Captain Sharko's Motley Flock" (Dyson Nestbox 1.19.0).

Every character is drawn by one function here, so they look the same in every picture. The characters
follow photos of the real flock and of Dusty the cat. Run this file to write the SVG files into
web/books/captain-sharko/. Plain Python 3, no libraries.
SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
SPDX-License-Identifier: EUPL-1.2
"""
import math, os, random

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'books', 'captain-sharko')
W, H = 800, 600
INK = '#2b1d14'

# ---- Colours of the crew (from the photos) ----------------------------------------------------------
CREW = {
    # Ayam Cemani cockerel: black all over, comb and wattles too, green sheen
    'sharko': dict(body='#17191d', dark='#0d0e10', sheen='#24573f', comb='#2a2b31', wattle='#2a2b31', beak='#2f2f35', legs='#2a2a2e', eye='#e9e2c8', cock=True),
    # Pekin: small, round, speckled cream, feathered feet
    'norris': dict(body='#f2e3c2', dark='#d8c39a', speck='#9a7b52', comb='#d9323f', wattle='#d9323f', beak='#e8b860', legs='#e8c48a', eye='#ffffff', pekin=True),
    # Black cockerel with a red comb and a blue-grey breast (Pekin x Cemani)
    'lonewolf': dict(body='#1d1f24', dark='#0f1013', breast='#6d7a8b', sheen='#3d5f7a', comb='#d32a39', wattle='#d32a39', beak='#3a3a3f', legs='#3b3b40', eye='#ffffff', cock=True),
    # Commercial orange hen: buff body, dark brown neck
    'mary': dict(body='#d99a58', dark='#b9763b', hackle='#7a3f1d', comb='#da2d3c', wattle='#da2d3c', beak='#efc178', legs='#eec99a', eye='#ffffff'),
    # Female Cemani: small, black, grey-black comb
    'lennon': dict(body='#1b1d22', dark='#0f1013', sheen='#2a6e6a', comb='#52545b', wattle='#3a3b40', beak='#3a3a40', legs='#2e2e33', eye='#e9e2c8'),
    # Pale yellow-cream hen with black flecks on her neck
    'yolko': dict(body='#f7ecc9', dark='#e5d39d', speck='#2c2c2c', hackle_speck=True, comb='#e0303f', wattle='#e0303f', beak='#f1c46e', legs='#e9cb98', eye='#ffffff'),
}

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def g(content, x=0, y=0, s=1.0, flip=False, rot=0):
    sx = -s if flip else s
    r = f' rotate({rot})' if rot else ''
    return f'<g transform="translate({x:.1f},{y:.1f}){r} scale({sx:.3f},{s:.3f})">{content}</g>'

def P(d, fill='none', stroke=INK, sw=3, extra=''):
    st = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{st} {extra}/>'

def E(cx, cy, rx, ry, fill, stroke=INK, sw=3, extra=''):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}"{st} {extra}/>'

def C(cx, cy, r, fill, stroke=INK, sw=3, extra=''):
    return E(cx, cy, r, r, fill, stroke, sw, extra)

def R(x, y, w, h, fill, stroke=INK, sw=3, rx=0, extra=''):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{st} {extra}/>'

def T(x, y, text, size=28, fill=INK, weight=800, anchor='middle', extra=''):
    return f'<text x="{x}" y="{y}" font-family="\'Trebuchet MS\', \'Segoe UI\', system-ui, sans-serif" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{esc(text)}</text>'

# ---- Chickens -------------------------------------------------------------------------------------------
def eye(x, y, c, look=(1.2, 0), size=1.0, closed=False, worried=False):
    if closed:
        return P(f'M{x-5*size},{y} Q{x},{y+4*size} {x+5*size},{y}', sw=2.5)
    out = C(x, y, 5.5 * size, c['eye'], sw=2)
    out += C(x + look[0] * size, y + look[1] * size, 3 * size, '#111', stroke=None)
    out += C(x + look[0] * size + 1, y + look[1] * size - 1.2, 1 * size, '#fff', stroke=None)
    if worried:
        out += P(f'M{x-6*size},{y-9*size} L{x+5*size},{y-11*size}', sw=2.5)
    return out

def comb_path(cx, cy, size, points=5):
    # A single comb along the top of the head
    w = 26 * size
    d = f'M{cx - w/2},{cy}'
    for i in range(points):
        x0 = cx - w/2 + w * i / points
        x1 = x0 + w / points / 2
        x2 = x0 + w / points
        h = (12 + (6 if 0 < i < points - 1 else 0)) * size
        d += f' Q{x0},{cy - h} {x1},{cy - h} Q{x2},{cy - h} {x2},{cy}'
    return d + ' Z'

def chicken(name, pose='stand', look=(1.2, 0), beak_open=False, hat=False, bandana=None, wing_up=False, eyes='open', extra_front='', holding=''):
    """A chicken facing right; the feet stand on y=60. pose: stand | sit | hop | swim"""
    c = CREW[name]
    cock = c.get('cock')
    pekin = c.get('pekin')
    small = name in ('lennon', 'norris')
    out = ''
    # Tail
    if name == 'sharko':
        # Long sickle feathers that arch up and cascade down behind him, with a green sheen
        for i, (up, back, drop) in enumerate([(-58, -80, 40), (-70, -100, 30), (-48, -112, 52), (-36, -96, 66), (-62, -60, 70), (-26, -84, 78)]):
            col = (c['dark'], c['body'], c['sheen'])[i % 3]
            out += P(f'M-24,-6 Q{back * 0.35:.0f},{up - 20} {back * 0.8:.0f},{up + 6} Q{back * 1.02:.0f},{up + drop * 0.5:.0f} {back * 0.92:.0f},{up + drop:.0f} Q{back * 0.7:.0f},{up + drop * 0.55:.0f} -16,10 Z', fill=col, sw=2.5)
        tail_cols = None
    elif cock:
        tail_cols = [c['dark'], c['body'], c.get('sheen', c['body'])]
        for i, (a, l) in enumerate([(-150, 78), (-128, 92), (-110, 80), (-165, 60)] if tail_cols else []):
            r = math.radians(a)
            tx, ty = -30 + l * math.cos(r), -6 + l * math.sin(r)
            out += P(f'M-26,-4 Q{-30 + l*0.6*math.cos(r) - 14},{-6 + l*0.6*math.sin(r) - 22} {tx:.1f},{ty:.1f} Q{tx + 18:.1f},{ty + 18:.1f} -18,8 Z', fill=tail_cols[i % 3])
    elif pekin:
        out += P('M-34,-6 Q-52,-34 -36,-44 Q-24,-30 -20,-12 Z', fill=c['dark'])
    else:
        out += P('M-30,-6 Q-58,-42 -40,-56 Q-30,-40 -22,-30 Q-26,-48 -12,-54 Q-12,-30 -8,-14 Z', fill=c['dark'])
    # Legs
    if pose in ('stand', 'hop'):
        lift = -10 if pose == 'hop' else 0
        for lx, ly in ((-8, 0), (10, lift)):
            if pekin:
                out += E(lx, 44 + ly, 13, 14, c['body'])
                out += P(f'M{lx-12},{52+ly} q-6,8 2,8 q4,6 10,0 q6,6 10,-2', fill=c['body'], sw=2.5)
            else:
                out += P(f'M{lx},{28} L{lx},{54 + ly}', stroke=c['legs'], sw=6)
                out += P(f'M{lx},{28} L{lx},{54 + ly}', stroke=INK, sw=1.2)
                out += P(f'M{lx - 10},{60 + ly} L{lx},{54 + ly} L{lx + 12},{60 + ly} M{lx},{54 + ly} L{lx + 3},{61 + ly}', stroke=c['legs'], sw=5)
    # Body
    rx, ry = (40, 36) if pekin else (44, 34)
    out += E(0, 6 if pekin else 2, rx, ry, c['body'])
    if c.get('breast'):
        out += P('M14,-18 Q46,-6 38,22 Q24,36 6,34 Q28,10 14,-18 Z', fill=c['breast'], stroke=None)
    if c.get('speck') and pekin:
        rnd = random.Random(7)
        for _ in range(28):
            a = rnd.uniform(0, 6.28); rr = rnd.uniform(0, 0.85)
            out += C(round(math.cos(a) * rx * rr, 1), round(6 + math.sin(a) * ry * rr, 1), 1.6, c['speck'], stroke=None)
    if c.get('sheen'):
        out += P('M-28,-10 Q-6,-22 18,-14', stroke=c['sheen'], sw=3, extra='opacity="0.8"')
        out += P('M-30,4 Q-10,-6 10,0', stroke=c['sheen'], sw=2.5, extra='opacity="0.6"')
    # Neck and head
    hx, hy = 30, -36
    neck = c.get('hackle', c['body'])
    out += P(f'M8,-20 Q16,-46 {hx},{hy - 16} Q{hx + 22},{hy - 6} {hx + 14},{hy + 16} Q{hx + 6},{hy + 30} 34,-2 Z', fill=neck)
    if c.get('hackle_speck'):
        rnd = random.Random(3)
        for _ in range(16):
            out += C(round(rnd.uniform(14, 40), 1), round(rnd.uniform(-28, -6), 1), 1.5, c['speck'], stroke=None)
    out += C(hx, hy, 18 if not small else 17, neck if c.get('hackle') else c['body'])
    # Comb (Cemanis are dark), wattles, beak, eye
    if name == 'sharko':
        # From the photo: a big, upright comb with sharp spikes, and long dark wattles
        out += P(f'M{hx - 20},{hy - 10} L{hx - 26},{hy - 30} L{hx - 12},{hy - 20} L{hx - 12},{hy - 44} L{hx - 2},{hy - 24} L{hx + 4},{hy - 48} L{hx + 10},{hy - 24} L{hx + 20},{hy - 42} L{hx + 20},{hy - 18} L{hx + 30},{hy - 30} L{hx + 22},{hy - 8} Z', fill=c['comb'], sw=2.5)
        out += P(f'M{hx - 8},{hy - 34} L{hx - 6},{hy - 22} M{hx + 6},{hy - 36} L{hx + 6},{hy - 22}', stroke='#4a4b52', sw=1.5)
        out += P(f'M{hx + 10},{hy + 8} q-2,22 8,30 q10,-4 6,-16 q-2,-10 -2,-16 Z', fill=c['wattle'], sw=2.5)
    else:
        out += P(comb_path(hx - 2, hy - 15, 0.75 if small else 0.95 if not cock else 1.15, 5 if cock else 4), fill=c['comb'], sw=2.5)
        out += P(f'M{hx + 12},{hy + 10} q2,{16 if cock else 10} {8},{14 if cock else 8} q4,-10 -2,-14 Z', fill=c['wattle'], sw=2.5)
    if beak_open:
        out += P(f'M{hx + 14},{hy - 4} L{hx + 31},{hy - 4} L{hx + 15},{hy + 1} Z', fill=c['beak'], sw=2.5)
        out += P(f'M{hx + 15},{hy + 3} L{hx + 28},{hy + 9} L{hx + 14},{hy + 7} Z', fill=c['beak'], sw=2.5)
    else:
        out += P(f'M{hx + 14},{hy - 5} L{hx + 31},{hy + 1} L{hx + 14},{hy + 6} Z', fill=c['beak'], sw=2.5)
    out += eye(hx + 6, hy - 3, c, look, closed=(eyes == 'closed'), worried=(eyes == 'worried'))
    if bandana:
        out += P(f'M{hx - 16},{hy + 14} Q{hx},{hy + 24} {hx + 14},{hy + 16} L{hx + 2},{hy + 34} Z', fill=bandana, sw=2.5)
    if hat:
        out += captain_hat(hx - 2, hy - 18)
    # Wing
    if wing_up:
        out += P('M-6,-4 Q-2,-58 34,-76 Q20,-50 30,-44 Q8,-40 14,-22 Q4,-14 -6,-4 Z', fill=c['dark'])
    else:
        out += P('M-24,-2 Q4,-16 22,2 Q14,22 -14,22 Q-30,14 -24,-2 Z', fill=c['dark'])
        out += P('M-18,8 Q0,6 12,10', sw=2)
    out += holding + extra_front
    return out

def captain_hat(x, y):
    return (P(f'M{x-30},{y+4} Q{x},{y-10} {x+30},{y+4} Q{x+14},{y-34} {x},{y-30} Q{x-14},{y-34} {x-30},{y+4} Z', fill='#14161a')
            + P(f'M{x-30},{y+4} Q{x},{y-10} {x+30},{y+4}', stroke='#e2b13c', sw=3)
            + chicken_skull(x, y - 14, 0.33, bg='#14161a'))

def chicken_skull(x, y, s=1.0, bg='#111', bones=False):
    """The Black-Feather's sign: a chicken's skull, with crossed drumsticks below when bones=True."""
    out = ''
    if bones:
        for a in (-35, 35):
            out += g(R(-34, -6, 68, 12, '#f4efe1', sw=2, rx=6) + C(-36, -5, 8, '#f4efe1', sw=2) + C(-36, 5, 8, '#f4efe1', sw=2) + E(28, 0, 14, 11, '#f4efe1', sw=2), 0, 26, 1, rot=a)
    out += C(0, 0, 22, '#f4efe1', sw=2.5)
    out += P('M-8,-20 q4,-14 8,-2 q4,-12 8,2', fill='#f4efe1', sw=2.5)
    out += P('M18,-4 L36,2 L18,8 Z', fill='#f4efe1', sw=2.5)
    out += C(4, -2, 6, bg, stroke=None)
    out += P('M-10,12 L-4,8 L2,12 L8,8', stroke=bg, sw=2.5)
    return g(out, x, y, s)

# ---- Quails -------------------------------------------------------------------------------------------
def quail(captain=False, pale=False, look=(1.2, 0), beak_open=False, tied=False, wet=False, egg=False, wing_up=False):
    body = '#f1ebdf' if pale else '#8a6a48'
    dark = '#cfc3ad' if pale else '#5d4530'
    out = ''
    out += P('M-30,-2 Q-46,-10 -40,-20 Q-30,-14 -24,-10 Z', fill=dark)  # tail
    for lx in (-8, 8):
        out += P(f'M{lx},26 L{lx},40 M{lx-7},44 L{lx},40 L{lx+8},44', stroke='#d9a77b', sw=4)
    out += E(0, 6, 36, 30, body)
    rnd = random.Random(11 if pale else 5)
    for _ in range(34):  # speckles and stripes
        a = rnd.uniform(0, 6.28); rr = rnd.uniform(0.1, 0.9)
        x, y = math.cos(a) * 32 * rr, 6 + math.sin(a) * 26 * rr
        col = '#bfae93' if pale else rnd.choice(['#f3e6c9', '#3b2a1c', '#c9a982'])
        out += P(f'M{x:.1f},{y:.1f} l5,1.5', stroke=col, sw=2.2)
    out += P('M-20,-2 Q4,-12 18,4 Q8,20 -14,18 Z', fill=dark)  # wing
    if wing_up:
        out += P('M-10,-2 Q-6,-44 24,-56 Q16,-34 22,-28 Q6,-26 8,-12 Z', fill=dark)
    hx, hy = 26, -20
    out += C(hx, hy, 15, body)
    if not pale:
        out += P(f'M{hx - 13},{hy - 2} Q{hx},{hy - 6} {hx + 12},{hy - 2}', stroke='#f3e6c9', sw=3)
        out += P(f'M{hx - 8},{hy - 13} Q{hx},{hy - 16} {hx + 8},{hy - 12}', stroke='#3b2a1c', sw=3)
    out += P(f'M{hx + 12},{hy - 3} L{hx + 24},{hy + 1} L{hx + 12},{hy + 5} Z', fill='#4a4038', sw=2.2) if not beak_open else (
        P(f'M{hx + 12},{hy - 4} L{hx + 24},{hy - 4} L{hx + 13},{hy} Z', fill='#4a4038', sw=2.2) + P(f'M{hx + 13},{hy + 2} L{hx + 22},{hy + 8} L{hx + 12},{hy + 6} Z', fill='#4a4038', sw=2.2))
    out += C(hx + 5, hy - 3, 4.5, '#ffffff', sw=2) + C(hx + 5 + look[0], hy - 3 + look[1], 2.5, '#111', stroke=None)
    if captain:
        # The inky black topknot, curled like a pirate's plume, and the skull-and-crossbones bandana
        out += P(f'M{hx - 2},{hy - 13} Q{hx - 8},{hy - 40} {hx + 10},{hy - 42} Q{hx + 18},{hy - 38} {hx + 10},{hy - 30} Q{hx + 4},{hy - 30} {hx + 4},{hy - 14} Z', fill='#111317', sw=2.5)
        out += P(f'M{hx - 16},{hy + 8} Q{hx},{hy + 18} {hx + 12},{hy + 10} L{hx - 2},{hy + 30} Z', fill='#15161a', sw=2.5)
        out += chicken_skull(hx - 1, hy + 17, 0.18, bg='#15161a')
    if wet:
        out += ''.join(C(x, y, 2.5, '#9fd3f0', stroke=None) for x, y in ((-20, -24), (34, -42), (-34, 10), (40, 6)))
    if tied:
        out += P('M-36,0 Q0,10 36,0', stroke='#c99a5b', sw=5) + P('M-34,14 Q0,24 34,14', stroke='#c99a5b', sw=5)
    if egg:
        out += g(royal_egg(), 0, -42, 0.55)
    return out

# ---- Dusty, the tortoiseshell cat ----------------------------------------------------------------------
def dusty(pose='sit', look=(0, 0), paw_up=False, mood='calm'):
    """Mostly black, ginger flecks, a ginger stripe on one side of her face, white bib, amber eyes."""
    black, ginger, white = '#1c1a1b', '#c7743a', '#f4efe6'
    out = ''
    if pose == 'sleep':
        out += E(0, 10, 70, 34, black)
        out += P('M-60,20 Q-90,0 -70,-24 Q-50,-30 -40,-10', fill='none', stroke=black, sw=14)  # tail
        out += P('M-60,20 Q-90,0 -70,-24 Q-50,-30 -40,-10', stroke=INK, sw=1.5)
        out += C(44, -2, 30, black)
        out += P('M24,-24 L30,-50 L44,-30 Z', fill=black) + P('M52,-30 L66,-48 L68,-20 Z', fill=black)
        out += P('M34,-26 Q38,-10 36,8', stroke=ginger, sw=7, extra='opacity="0.9"')
        out += P('M34,-2 Q40,2 46,-2', sw=2.5) + P('M50,-2 Q56,2 62,-2', sw=2.5)
        out += E(50, 10, 5, 3.5, '#e9a3a3', sw=1.5)
        rnd = random.Random(2)
        for _ in range(16):
            out += C(round(rnd.uniform(-60, 40), 1), round(rnd.uniform(-10, 30), 1), 2.2, ginger, stroke=None)
        out += T(80, -50, 'z', 26, '#f4e6b0') + T(100, -74, 'z', 34, '#f4e6b0')
        return out
    # Sitting, facing us
    out += P('M40,40 Q90,30 80,-10 Q76,-30 64,-22', stroke=black, sw=14) + P('M40,40 Q90,30 80,-10 Q76,-30 64,-22', stroke=INK, sw=1.5)  # tail
    out += P('M-40,60 Q-50,0 -26,-30 L26,-30 Q50,0 40,60 Z', fill=black)  # body
    out += P('M-16,-24 Q0,-30 16,-24 Q20,10 0,30 Q-20,10 -16,-24 Z', fill=white, stroke=None)  # bib
    rnd = random.Random(9)
    for _ in range(14):
        out += C(round(rnd.uniform(-36, 36), 1), round(rnd.uniform(0, 54), 1), 2.4, ginger, stroke=None)
    if paw_up:
        out += P('M20,10 Q50,-20 56,-56', stroke=black, sw=16) + C(58, -60, 9, black) + P('M20,10 Q50,-20 56,-56', stroke=INK, sw=1.5)
    else:
        out += E(16, 58, 12, 7, black)
    out += E(-16, 58, 12, 7, black)
    # Head
    out += P('M-36,-56 L-32,-96 L-10,-74 Z', fill=black) + P('M36,-56 L32,-96 L10,-74 Z', fill=black)
    out += P('M-30,-62 L-29,-86 L-16,-72 Z', fill='#e9a3a3', stroke=None)
    out += E(0, -52, 40, 34, black)
    out += P('M-12,-84 Q-22,-60 -26,-34 Q-18,-40 -8,-50 Q-4,-70 -12,-84 Z', fill=ginger, stroke=None)  # the ginger stripe
    out += P('M-2,-42 Q2,-32 6,-30 L2,-26 Z', fill=ginger, stroke=None)
    for ex in (-15, 15):
        out += E(ex, -56, 9, 10, '#e7b63e', sw=2) + E(ex + look[0], -56 + look[1], 3, 7.5 if mood != 'worried' else 5, '#111', stroke=None) + C(ex + 2 + look[0], -60, 1.6, '#fff', stroke=None)
    if mood == 'worried':
        out += P('M-24,-72 L-8,-68 M24,-72 L8,-68', sw=2.5)
    out += P('M-5,-40 L5,-40 L0,-34 Z', fill='#e9a3a3', sw=1.8)
    out += P('M0,-34 Q-6,-28 -10,-30 M0,-34 Q6,-28 10,-30', sw=2) if mood != 'worried' else P('M-8,-27 Q0,-32 8,-27', sw=2)
    for s in (-1, 1):
        out += P(f'M{s*12},-36 L{s*44},-42 M{s*12},-33 L{s*44},-32', stroke='#d8d2c6', sw=1.4)
    return out

# ---- Clarence the crab, the egg, things ----------------------------------------------------------------
def crab(wave=False):
    red, dark = '#e0553a', '#a8341f'
    out = ''
    for s in (-1, 1):
        for i in range(3):
            out += P(f'M{s*20},{6 + i*7} Q{s*40},{i*8} {s*46},{20 + i*8}', stroke=dark, sw=5)
    claw_y = -40 if wave else -8
    for s in (-1, 1):
        cy = claw_y if (wave and s == 1) else -8
        out += P(f'M{s*26},0 Q{s*44},{cy + 14} {s*48},{cy}', stroke=dark, sw=6)
        out += P(f'M{s*48},{cy + 4} q{s*18},-6 {s*14},-22 q{-s*6},10 {-s*14},4 q{s*10},-12 0,-14 q{-s*14},8 0,32 Z', fill=red, sw=2.5)
    out += E(0, 6, 34, 22, red)
    for ex in (-10, 10):
        out += P(f'M{ex},-12 L{ex},-30', stroke=dark, sw=3) + C(ex, -32, 7, '#fff', sw=2) + C(ex + 1.5, -31, 3, '#111', stroke=None)
    out += P('M-10,12 Q0,20 10,12', sw=2.5)
    return out

def royal_egg(glow=False):
    out = ''
    if glow:
        out += E(0, 0, 70, 84, '#ffe27a', stroke=None, extra='opacity="0.3"')
    out += E(0, 0, 40, 52, '#1f4fb4')
    out += P('M-40,-6 Q0,10 40,-6', stroke='#e9bf3c', sw=6) + P('M-36,22 Q0,36 36,22', stroke='#e9bf3c', sw=5)
    out += P('M0,-52 L0,52', stroke='#e9bf3c', sw=3, extra='opacity="0.8"')
    out += P('M-30,-30 Q0,-20 30,-30', stroke='#e9bf3c', sw=4)
    for x, y, col in ((-18, 8, '#e43f5a'), (18, 8, '#3fd0a0'), (0, -38, '#ffffff'), (-20, -16, '#ffd84d'), (20, -16, '#ffd84d'), (0, 30, '#e43f5a')):
        out += C(x, y, 4.5, col, sw=1.5)
    out += P('M-24,-34 Q-28,-20 -22,-8', stroke='#ffffff', sw=4, extra='opacity="0.5"')
    return out

def newspaper(x, y, s=1.0, rot=0, egg=True):
    out = R(-60, -42, 120, 84, '#efe9d8', sw=2.5)
    out += T(0, -24, 'THE BAY TIMES', 13, INK, 900)
    out += P('M-52,-16 L52,-16', sw=1.5)
    out += T(-18, -2, 'WRECK', 11, INK, 900) + T(-18, 10, 'FOUND!', 11, INK, 900)
    for i in range(4):
        out += P(f'M-52,{20 + i*6} L10,{20 + i*6}', stroke='#8a8170', sw=2)
    if egg:
        out += R(16, -10, 38, 44, '#f8f4e8', sw=1.5) + g(royal_egg(), 35, 12, 0.3)
    return g(out, x, y, s, rot=rot)

# ---- Places ---------------------------------------------------------------------------------------------
def defs():
    return '''<defs>
<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1638"/><stop offset="1" stop-color="#2c3f7a"/></linearGradient>
<linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3f7d"/><stop offset=".55" stop-color="#c46b7a"/><stop offset="1" stop-color="#f2b26b"/></linearGradient>
<linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fa8dc"/><stop offset=".6" stop-color="#f7c98b"/><stop offset="1" stop-color="#f6a36b"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4a7a"/><stop offset="1" stop-color="#0e2a4d"/></linearGradient>
<linearGradient id="daySea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8fc4"/><stop offset="1" stop-color="#1f5f93"/></linearGradient>
<linearGradient id="cave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2420"/><stop offset="1" stop-color="#4a3c30"/></linearGradient>
<radialGradient id="moonGlow"><stop offset="0" stop-color="#fff8d6" stop-opacity=".9"/><stop offset="1" stop-color="#fff8d6" stop-opacity="0"/></radialGradient>
<radialGradient id="boom"><stop offset="0" stop-color="#fff7b0"/><stop offset=".5" stop-color="#ffb13b"/><stop offset="1" stop-color="#e0452c" stop-opacity="0"/></radialGradient>
<radialGradient id="gold"><stop offset="0" stop-color="#fff1a6"/><stop offset="1" stop-color="#d9a21e"/></radialGradient>
</defs>'''

def stars(n=40, seed=1, top=330):
    rnd = random.Random(seed)
    return ''.join(C(round(rnd.uniform(0, W), 1), round(rnd.uniform(0, top), 1), round(rnd.uniform(0.8, 2.2), 1), '#fff8dc', stroke=None, extra=f'opacity="{rnd.uniform(.5, 1):.2f}"') for _ in range(n))

def moon(x, y, r=46):
    return C(x, y, r * 2.4, 'url(#moonGlow)', stroke=None) + C(x, y, r, '#fff4c4', stroke=None) + C(x - r * .3, y - r * .2, r * .18, '#efe0a6', stroke=None) + C(x + r * .25, y + r * .3, r * .12, '#efe0a6', stroke=None)

def waves(y, col='url(#sea)', crest='#7fb3e0', seed=3, rough=1.0):
    out = R(0, y, W, H - y, col, stroke=None)
    rnd = random.Random(seed)
    for row in range(5):
        yy = y + 14 + row * 30
        d = f'M0,{yy}'
        for x in range(0, W + 60, 60):
            d += f' q15,{-10*rough} 30,0 q15,{10*rough} 30,0'
        out += P(d, stroke=crest, sw=3, extra=f'opacity="{0.7 - row*0.1:.2f}"')
    return out

def ship(x, y, s=1.0, flag=True, crew='', sail='#efe4c8', name='Black-Feather', tilt=0):
    """The Black-Feather: a small wooden pirate ship. crew is drawn on the deck (deck at y=-6)."""
    out = ''
    # mast, sail and flag
    out += R(-6, -230, 12, 226, '#6b4428', sw=2.5)
    out += P('M-2,-210 Q70,-170 60,-60 L-2,-60 Z', fill=sail)
    out += P('M8,-200 Q60,-160 54,-70', stroke='#d6c8a6', sw=2)
    out += R(-22, -246, 44, 26, '#6b4428', sw=2.5, rx=4)  # crow's nest
    if flag:
        out += P('M0,-246 L0,-290', sw=3) + R(0, -292, 64, 40, '#111317', sw=2.5) + chicken_skull(30, -276, 0.38, bg='#111317', bones=True)
    out += crew
    # hull
    out += P('M-150,-8 L150,-8 Q140,40 100,52 L-110,52 Q-150,40 -160,-20 Z', fill='#7a4a2a')
    out += P('M-152,8 L146,8 M-140,26 L136,26', stroke='#5a3219', sw=3)
    for i in range(5):
        out += C(-90 + i * 45, 16, 6, '#2a1c12', sw=2)
    out += P('M-160,-20 L-176,-34', sw=5) + P('M150,-8 L190,-28', sw=5)  # bowsprit
    if name:
        out += T(10, 44, name, 15, '#e9c46a', 800)
    return g(out, x, y, s, rot=tilt)

def coop(x, y, s=1.0):
    out = R(-110, -90, 220, 120, '#b9784a', sw=3)
    for i in range(6):
        out += P(f'M{-110 + i*40},-90 L{-110 + i*40},30', stroke='#9a5f37', sw=2)
    out += P('M-130,-90 L0,-150 L130,-90 Z', fill='#7d3b2b')
    out += R(-24, -30, 48, 60, '#5a3219', sw=3, rx=4)
    out += P('M-24,30 L-60,62 L-24,62 Z', fill='#b48a5e', sw=2.5)
    return g(out, x, y, s)

def house_on_cliff(x, y, s=1.0, lit=True):
    out = P('M-200,120 L-160,10 L140,0 L200,120 Z', fill='#5d5a52')  # cliff top
    out += R(-90, -90, 180, 110, '#e8d9bd', sw=3)
    out += P('M-110,-90 L0,-160 L110,-90 Z', fill='#8f3b2f')
    for wx in (-60, 30):
        out += R(wx, -60, 34, 34, '#ffd98a' if lit else '#7b8ca3', sw=3)
        out += P(f'M{wx + 17},-60 L{wx + 17},-26 M{wx},-43 L{wx + 34},-43', sw=2)
    out += R(-12, -30, 26, 50, '#6b4428', sw=3)
    return g(out, x, y, s)

def barn(x, y, s=1.0):
    out = R(-100, -110, 200, 140, '#8e3a2b', sw=3)
    out += P('M-118,-108 L0,-180 L118,-108 Z', fill='#6b2a1f')
    out += R(-40, -50, 80, 80, '#6b2a1f', sw=3) + P('M-40,-50 L40,30 M40,-50 L-40,30', stroke='#e8d9bd', sw=4)
    return g(out, x, y, s)

def rocks(x, y, s=1.0, seed=1, col='#4c4a50'):
    rnd = random.Random(seed)
    out = ''
    for i in range(3):
        w = rnd.uniform(40, 80); h = rnd.uniform(60, 140)
        ox = i * 50 - 50
        out += P(f'M{ox - w/2:.0f},0 L{ox - w/4:.0f},{-h:.0f} L{ox + w/6:.0f},{-h*0.8:.0f} L{ox + w/2:.0f},0 Z', fill=col)
        out += P(f'M{ox - w/4:.0f},{-h:.0f} L{ox:.0f},{-h*0.4:.0f}', stroke='#6c6a72', sw=2)
    return g(out, x, y, s)

def spray(x, y, n=10, seed=4):
    rnd = random.Random(seed)
    return ''.join(C(round(x + rnd.uniform(-40, 40), 1), round(y + rnd.uniform(-30, 10), 1), round(rnd.uniform(2, 5), 1), '#d8eefa', stroke=None, extra='opacity="0.85"') for _ in range(n))

def svg(body, title):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{esc(title)}"><title>{esc(title)}</title>{defs()}{body}</svg>\n'

# ---- The pictures ---------------------------------------------------------------------------------------
def crew_on_deck(names, x0=-110, step=48, s=0.5, **kw):
    return ''.join(g(chicken(n, **kw.get(n, {})), x0 + i * step, -36, s) for i, n in enumerate(names))

def cover():
    b = R(0, 0, W, H, 'url(#night)', stroke=None) + stars(60, 2, 300) + moon(690, 210, 44) + waves(450, seed=1)
    deck = crew_on_deck(['norris', 'mary', 'yolko', 'lonewolf'], x0=-120, step=46, s=0.46)
    b += ship(330, 478, 1.0, crew=deck + g(chicken('lennon', look=(2, -1)), -2, -262, 0.34))
    b += rocks(600, 520, 1.1, 7) + P('M520,486 Q600,470 690,486 L690,520 L520,520 Z', fill='#4c4a50')
    b += g(chicken('sharko', hat=True, wing_up=True, beak_open=True), 600, 404, 1.35)
    b += R(150, 18, 500, 150, '#f7ecd2', sw=4, rx=18) + T(400, 76, "Captain Sharko's", 50, '#7a2a1d', 900) + T(400, 128, 'Motley Flock', 50, '#1f4fb4', 900)
    b += T(400, 158, 'by James Dyson', 20, '#5a4636', 700)
    return svg(b, "Captain Sharko on the bow of the Black-Feather under the full moon")

def p_coop():
    b = R(0, 0, W, H, 'url(#dusk)', stroke=None) + P('M0,380 Q200,350 400,370 T800,360 L800,600 L0,600 Z', fill='#6f8a3f', stroke=None)
    b += house_on_cliff(130, 300, 0.8) + barn(690, 330, 0.85)
    b += P('M0,400 L800,400 L800,600 L0,600 Z', fill='#8a6a46', stroke=None)
    b += coop(420, 420, 1.1)
    b += g(chicken('sharko', look=(2, 0)), 420, 255, 0.8)
    # digging hens and flying dirt
    b += g(chicken('mary', pose='hop', look=(1, 2)), 250, 500, 0.75) + g(chicken('yolko', look=(1, 2)), 600, 520, 0.7, flip=True)
    b += g(chicken('norris'), 330, 545, 0.6) + g(chicken('lonewolf', look=(-1, 2)), 690, 500, 0.7, flip=True)
    b += E(470, 545, 70, 18, '#4a3624', stroke=None)
    rnd = random.Random(5)
    for _ in range(18):
        b += C(round(rnd.uniform(400, 540), 1), round(rnd.uniform(470, 540), 1), round(rnd.uniform(2, 5), 1), '#5b4330', stroke=None)
    b += newspaper(110, 520, 0.7, rot=-8, egg=False) + g(dusty(look=(3, 0)), 110, 470, 0.6)
    return svg(b, 'Evening at the coop: Sharko keeps watch from the roof while the hens dig, and Dusty sits on her newspaper')

def p_hatch():
    b = R(0, 0, W, H, 'url(#dusk)', stroke=None) + R(0, 300, W, 300, '#8a6a46', stroke=None)
    b += coop(640, 300, 0.8)
    b += E(400, 450, 150, 52, '#5b4330', stroke=None) + E(400, 452, 118, 38, '#1a120c')
    b += P('M290,440 L300,300 L500,300 L510,440 Z', fill='#9a6a40')  # the hatch door, opened up
    for i in range(1, 5):
        b += P(f'M{290 + i*44},440 L{300 + i*40},300', stroke='#7a4a2a', sw=3)
    b += R(330, 330, 140, 10, '#6b4428', sw=2) + C(400, 380, 8, '#c9a227', sw=2)
    b += E(400, 456, 112, 30, '#120c08', stroke=None)
    b += g(chicken('yolko', pose='hop', look=(1, 2)), 420, 470, 0.55) + g(chicken('norris', look=(1, 2)), 350, 480, 0.5)
    b += g(chicken('sharko', look=(-2, 0), beak_open=True), 590, 470, 0.9, flip=True)
    b += g(dusty(paw_up=True, look=(-3, 0)), 150, 470, 0.85) + newspaper(260, 540, 0.65, rot=6)
    return svg(b, 'The secret hatch: the crew hops down into the tunnel while Dusty slides the newspaper to Sharko')

def p_cave():
    b = R(0, 0, W, H, '#1c1714', stroke=None)
    b += P('M0,0 L800,0 L800,600 L0,600 Z M120,600 Q100,180 400,140 Q700,180 680,600 Z', fill='url(#cave)', extra='fill-rule="evenodd"')
    b += P('M120,600 Q100,180 400,140 Q700,180 680,600', stroke='#151110', sw=6)
    b += R(0, 470, W, 130, '#d7bb84', stroke=None)
    b += P('M140,470 Q400,440 660,470 L660,490 L140,490 Z', fill='#1d4a7a', stroke=None)
    b += ship(400, 452, 0.55, crew='')
    names = ['norris', 'lonewolf', 'mary', 'lennon', 'yolko']
    for i, n in enumerate(names):
        b += g(chicken(n, look=(-1.5, 0)), 150 + i * 62, 548, 0.55, flip=True)
    b += g(chicken('sharko', hat=True, wing_up=True, beak_open=True), 590, 540, 0.95, flip=False)
    b += T(600, 330, 'All feathers on deck!', 26, '#f7ecd2', 900)
    return svg(b, 'In the hidden cave the crew lines up in front of Captain Sharko, with the little pirate ship behind them')

def p_sail():
    b = R(0, 0, W, H, 'url(#night)', stroke=None) + stars(70, 4) + moon(170, 110, 46)
    b += P('M560,600 L560,260 Q640,200 800,230 L800,600 Z', fill='#2d2a2a') + P('M600,420 Q660,330 760,360 L760,600 L600,600 Z', fill='#0d0b0b', stroke=None)
    b += waves(430, seed=6)
    deck = crew_on_deck(['norris', 'mary', 'lonewolf'], x0=-110, step=50, s=0.48) + g(chicken('sharko', hat=True), 100, -40, 0.55)
    b += ship(360, 450, 1.0, crew=deck + g(chicken('lennon', look=(2, -2), wing_up=True), 0, -262, 0.34) + g(chicken('yolko', wing_up=True), -60, -100, 0.45))
    b += T(400, 560, '', 1)
    return svg(b, 'The Black-Feather slips out of the cave under the full moon, with Lennon in the crow’s nest and the flag flying')

def p_paper():
    b = R(0, 0, W, H, '#2a2440', stroke=None) + R(0, 0, W, 250, 'url(#night)', stroke=None) + stars(30, 8, 230) + moon(680, 90, 34)
    b += R(0, 250, W, 350, '#8a5a34', stroke=None)
    for i in range(8):
        b += P(f'M0,{280 + i*44} L800,{280 + i*44}', stroke='#6e4426', sw=3)
    b += P('M180,380 L620,380 L660,470 L140,470 Z', fill='#6b4428') + newspaper(400, 420, 1.6, rot=-3)
    b += g(chicken('sharko', hat=True, beak_open=True, look=(1, 2)), 130, 360, 0.9)
    b += g(chicken('lennon', beak_open=True, wing_up=True, look=(1, 2)), 260, 300, 0.7)
    b += g(chicken('norris', look=(-1, 2)), 690, 380, 0.75, flip=True) + g(chicken('mary', look=(-1, 2)), 560, 300, 0.7, flip=True)
    b += g(chicken('yolko', look=(-1, 2)), 440, 270, 0.6, flip=True) + g(chicken('lonewolf', look=(1, 2)), 340, 260, 0.6)
    return svg(b, 'Around the table the crew reads the newspaper: the wreck has been found, with the Royal Blue Egg inside')

def p_rocks():
    b = R(0, 0, W, H, '#1b2440', stroke=None) + stars(20, 9, 200) + moon(110, 80, 30)
    b += waves(330, seed=2, rough=2.2)
    b += rocks(120, 520, 1.3, 1) + rocks(700, 500, 1.4, 2) + rocks(640, 360, 0.8, 3)
    deck = g(R(-26, -60, 52, 6, '#6b4428', sw=2) + C(0, -82, 26, 'none', stroke='#6b4428', sw=6) + ''.join(P(f'M0,-82 L{26*math.cos(a):.1f},{-82 + 26*math.sin(a):.1f}', stroke='#6b4428', sw=4) for a in [k * math.pi / 4 for k in range(8)]), 20, -10, 1)
    deck += g(chicken('norris', beak_open=True, look=(2, -1)), 20, -36, 0.75) + g(chicken('sharko', hat=True, beak_open=True, wing_up=True), -100, -40, 0.6)
    b += ship(380, 430, 1.0, crew=deck + g(chicken('lonewolf', beak_open=True, look=(2, 0)), 140, -40, 0.55), tilt=-8)
    b += spray(560, 330, 18, 1) + spray(240, 340, 12, 2)
    b += T(560, 140, 'Hard to port!', 34, '#f7ecd2', 900)
    return svg(b, 'Chick-Norris spins the wheel with her feathery feet as the ship dodges the jagged rocks')

def p_wreck():
    b = R(0, 0, W, H, 'url(#night)', stroke=None) + stars(50, 12) + moon(660, 100, 40) + waves(400, seed=8)
    # The Rosemary, upside down
    b += P('M330,420 Q360,250 560,240 Q720,250 760,420 Z', fill='#5a4636') + P('M380,350 Q560,300 740,350', stroke='#3c2e24', sw=4)
    b += P('M540,240 L548,210 L556,240', fill='#5a4636') + T(560, 400, 'THE ROSEMARY', 16, '#c9b08a', 800)
    b += ship(170, 430, 0.75, crew=crew_on_deck(['mary'], x0=0, s=0.5))
    b += P('M270,380 L420,320', stroke='#8a5a34', sw=12) + P('M270,380 L420,320', stroke=INK, sw=2)
    b += g(chicken('yolko', pose='hop'), 320, 330, 0.5) + g(chicken('norris', pose='hop'), 390, 290, 0.45) + g(chicken('sharko', hat=True), 470, 250, 0.6)
    return svg(b, 'Lone-Wolf lowers the plank onto the upturned wreck of The Rosemary, and the pirates hop across')

def p_boom():
    b = R(0, 0, W, H, '#2e2620', stroke=None)
    for i in range(9):
        b += P(f'M{i*100},0 L{i*100 - 30},600', stroke='#3d322a', sw=8)
    b += C(450, 300, 260, 'url(#boom)', stroke=None)
    b += R(360, 330, 170, 170, '#55606b', sw=4, rx=8) + R(380, 350, 130, 130, '#2a2f35', sw=3) + C(445, 415, 30, '#7c8794', sw=3)
    b += g(R(-70, -70, 140, 140, '#6c7884', sw=4, rx=8) + C(0, 0, 26, '#8e99a5', sw=3), 640, 170, 1, rot=24)
    b += P('M560,230 L600,210 M570,260 L610,250', stroke='#fff3b0', sw=4)
    b += T(450, 160, 'BOOM!', 92, '#ffe36b', 900, extra=f'stroke="{INK}" stroke-width="4"')
    b += g(chicken('mary', eyes='closed'), 240, 520, 0.75) + g(chicken('sharko', hat=True, eyes='closed'), 110, 520, 0.8)
    b += g(chicken('yolko', beak_open=True, eyes='worried', look=(2, -1)), 680, 520, 0.7, flip=True)
    for x, y, a in ((640, 380, 20), (700, 330, -30), (600, 330, 50)):
        b += g(P('M0,0 Q10,-20 0,-40 Q-10,-20 0,0 Z', fill='#f7ecc9', sw=2), x, y, 0.9, rot=a)
    return svg(b, 'BOOM! Mary’s “candle” blows the safe door off – and a few of Yolko’s feathers with it')

def p_speckle():
    b = R(0, 0, W, H, '#2e2620', stroke=None)
    for i in range(9):
        b += P(f'M{i*100},0 L{i*100 - 30},600', stroke='#3d322a', sw=8)
    b += R(0, 210, W, 22, '#7b6a5c', sw=3) + C(140, 221, 10, '#5e5047', sw=2) + C(700, 221, 10, '#5e5047', sw=2)
    b += g(quail(captain=True, beak_open=True, look=(-2, 1)), 470, 164, 1.6, flip=True)
    b += P('M410,150 Q350,130 330,175', stroke='#7a5230', sw=6)
    b += g(royal_egg(glow=True), 318, 172, 0.55)
    b += g(chicken('sharko', hat=True, beak_open=True, look=(1, -3)), 230, 500, 1.0)
    b += g(chicken('norris', beak_open=True, look=(-1, -3)), 520, 520, 0.75, flip=True)
    b += g(chicken('mary', look=(-1, -3)), 640, 520, 0.7, flip=True) + g(chicken('lonewolf', look=(1, -3)), 90, 520, 0.6)
    b += R(150, 282, 500, 50, '#f7ecd2', sw=3, rx=14) + T(400, 315, 'Thanks for doing the heavy lifting, darlings!', 21, INK, 800)
    return svg(b, 'Captain Speckle-Eye the quail, with his inky topknot and skull bandana, hooks the egg away from Sharko')

def p_rescue():
    b = R(0, 0, W, H, '#20314f', stroke=None) + stars(25, 14, 200) + waves(300, seed=11)
    # The Speckled Pearl, belly-up
    b += P('M470,330 Q520,220 640,210 Q760,220 790,330 Z', fill='#c9b59a') + T(630, 315, 'SPECKLED PEARL', 14, '#5a4636', 800)
    b += g(quail(pale=True, wet=True), 700, 200, 0.45) + g(quail(wet=True), 750, 205, 0.4, flip=True)
    b += ship(170, 380, 0.8, crew=g(chicken('mary', wing_up=True, beak_open=True), 40, -36, 0.6) + g(chicken('sharko', hat=True), -60, -36, 0.55))
    b += P('M230,300 Q330,250 390,420', stroke='#c99a5b', sw=5) + C(392, 424, 16, 'none', stroke='#c99a5b', sw=5)
    b += g(quail(captain=True, wet=True, wing_up=True), 400, 430, 0.9, flip=True)
    b += P('M330,460 q20,-12 40,0 q20,12 40,0 q20,-12 40,0', stroke='#cfe6f7', sw=4)
    b += T(560, 120, "We're pirates, not monsters!", 28, '#f7ecd2', 900)
    return svg(b, 'Mary throws a rope to Captain Speckle-Eye, who is struggling in the waves beside his capsized ship')

def p_fishing():
    b = R(0, 0, W, H, '#20314f', stroke=None) + stars(30, 15, 220) + moon(680, 80, 32) + waves(330, seed=13)
    b += ship(180, 360, 0.85, crew=g(chicken('mary', beak_open=True, look=(2, 2)), 60, -36, 0.7) + g(chicken('yolko', look=(2, 2)), -40, -36, 0.55))
    b += P('M300,250 Q470,230 480,420', stroke='#c99a5b', sw=4)
    b += g(royal_egg(glow=True), 480, 440, 0.8)
    b += g(P('M-40,0 L20,0 Q40,0 40,-14 L-26,-30 L-40,-30 Z', fill='#5b3a24') + P('M-36,-10 L30,-8', stroke='#c9b08a', sw=2), 620, 420, 1.0, rot=12)
    b += g(crab(), 650, 300, 0.8)
    b += T(650, 230, '?!', 30, '#f7ecd2', 900)
    return svg(b, 'Mary fishes up an old shoe, a very surprised crab – and then the Royal Blue Egg!')

def p_beach():
    b = R(0, 0, W, H, 'url(#dawn)', stroke=None) + C(640, 330, 60, '#ffd27a', stroke=None, extra='opacity="0.9"')
    b += waves(320, col='url(#daySea)', crest='#cde7f7', seed=17) + P('M0,420 Q300,370 800,430 L800,600 L0,600 Z', fill='#ecd29a')
    b += P('M680,420 Q700,330 720,320 Q726,300 744,312 Q760,320 750,340 Q740,360 750,420', fill='#5d8a3a')
    for i, (x, pale) in enumerate(((220, False), (300, True), (380, False))):
        b += g(quail(captain=(i == 0), pale=pale, tied=True, look=(1.5, 0)), x, 470, 0.75)
    b += g(crab(wave=True), 520, 500, 0.8)
    b += P('M560,360 L700,360 Q690,392 620,396 Q570,392 560,360 Z', fill='#7a4a2a')
    b += g(chicken('yolko', wing_up=True), 590, 352, 0.4) + g(chicken('lennon'), 630, 352, 0.36) + g(chicken('mary'), 670, 352, 0.38)
    b += T(280, 300, 'Thank you, Clarence!', 26, INK, 900)
    return svg(b, 'The quails are left on a quiet beach with Clarence the crab, who will snip their ropes at sunrise')

def p_shutters():
    b = R(0, 0, W, H, '#5b5770', stroke=None) + R(0, 430, W, 170, '#6e5c4e', stroke=None)
    b += R(220, 70, 360, 300, 'url(#dawn)', sw=6)
    b += R(220, 70, 150, 300, '#3f6a8a', sw=5) + R(430, 70, 150, 300, '#3f6a8a', sw=5)
    for i in range(7):
        b += P(f'M232,{100 + i*38} L358,{100 + i*38}', stroke='#2c4d66', sw=4) + P(f'M442,{100 + i*38} L568,{100 + i*38}', stroke='#2c4d66', sw=4)
    b += P('M370,70 L430,70 L430,370 L370,370 Z', fill='#f6c88b', stroke=None, extra='opacity="0.8"')
    b += R(180, 370, 440, 26, '#e8d9bd', sw=4)
    b += g(dusty(paw_up=True, look=(3, -2), mood='worried'), 330, 330, 0.85)
    b += R(40, 470, 220, 60, '#e9e1f0', sw=3, rx=12) + T(150, 510, 'Z z z', 28, '#7d6f95', 800)
    return svg(b, 'Dusty creeps into the bedroom and pulls the shutters closed, so the family sleeps on')

def p_dawn():
    b = R(0, 0, W, H, 'url(#dawn)', stroke=None) + C(680, 220, 70, '#ffd27a', stroke=None)
    b += R(0, 400, W, 200, '#8a6a46', stroke=None) + house_on_cliff(120, 300, 0.7, lit=False)
    b += coop(450, 400, 1.1)
    b += g(chicken('sharko', beak_open=True, look=(2, -2), wing_up=True), 450, 235, 0.95)
    b += T(560, 140, 'Cock-a-doodle-doo!', 36, '#7a2a1d', 900)
    # The father with the morning feed, scratching his head – drawn from the photo of James: long wavy fair hair, a beard, a white shirt
    hair, beard, skin, shirt = '#c9a86a', '#a9845a', '#efc6a2', '#f8f8f4'
    dad = P('M-34,-150 Q-40,-120 -30,-104 L30,-104 Q40,-120 34,-150 Z', fill=hair)  # hair to the shoulders, behind
    dad += R(-34, -124, 68, 104, shirt, sw=3, rx=14) + P('M0,-122 L0,-30', stroke='#d8d8d0', sw=2) + P('M-10,-122 L0,-108 L10,-122', sw=2)
    dad += P('M-22,-20 L-24,44 M22,-20 L24,44', stroke='#3c4a5a', sw=16)
    dad += P('M-30,-110 Q-62,-70 -62,-40', stroke=shirt, sw=14) + P('M-30,-110 Q-62,-70 -62,-40', stroke=INK, sw=1.5)
    dad += R(-86, -48, 46, 42, '#c9c9c9', sw=3, rx=4) + P('M-86,-48 Q-63,-74 -40,-48', sw=3)
    dad += C(0, -150, 25, skin)
    dad += P('M-22,-140 Q-26,-112 0,-104 Q26,-112 22,-140 Q12,-124 0,-128 Q-12,-124 -22,-140 Z', fill=beard)  # the beard
    dad += P('M-28,-150 Q-30,-186 0,-182 Q32,-186 28,-150 Q20,-170 4,-168 Q-12,-170 -28,-150 Z', fill=hair)  # wavy fringe
    dad += P('M-26,-160 Q-34,-140 -30,-118 M26,-160 Q34,-140 30,-118', stroke=hair, sw=8)
    dad += C(-9, -152, 2.6, '#111', stroke=None) + C(9, -152, 2.6, '#111', stroke=None) + P('M-14,-160 L-5,-158 M14,-160 L5,-158', sw=2)
    dad += P('M28,-112 Q58,-150 24,-178', stroke=shirt, sw=13) + P('M28,-112 Q58,-150 24,-178', stroke=INK, sw=1.5) + C(22, -178, 8, skin, sw=2)
    dad += T(46, -196, '?', 34, INK, 900)
    b += g(dad, 700, 520, 0.9)
    b += g(chicken('mary'), 250, 540, 0.6) + g(chicken('norris'), 330, 560, 0.5) + g(chicken('yolko'), 560, 560, 0.55, flip=True)
    b += g(dusty(look=(-3, 0)), 90, 540, 0.55)
    return svg(b, 'Sunrise: Sharko crows from the roof of the coop while the puzzled father brings the morning feed')

def p_treasure():
    b = R(0, 0, W, H, '#5a4634', stroke=None) + E(400, 440, 340, 220, '#f3c96b', stroke=None, extra='opacity="0.35"')
    b += P('M0,0 L800,0 L800,600 L0,600 Z M60,600 Q60,90 400,70 Q740,90 740,600 Z', fill='#2a211a', extra='fill-rule="evenodd"')
    rnd = random.Random(21)
    for _ in range(90):
        x = rnd.uniform(90, 710); y = rnd.uniform(430, 560)
        b += E(round(x, 1), round(y, 1), 12, 6, 'url(#gold)', sw=1.5)
    b += R(80, 360, 160, 110, '#7a4a2a', sw=3, rx=8) + P('M80,360 Q160,300 240,360', fill='#8a5a34') + C(160, 410, 10, '#e9bf3c', sw=2)
    for x, y, col in ((620, 400, '#3fae6a'), (680, 430, '#c0392b'), (560, 440, '#e9bf3c')):
        b += E(x, y, 22, 28, col, sw=2.5) + P(f'M{x - 22},{y} Q{x},{y + 8} {x + 22},{y}', stroke='#e9bf3c', sw=3)
    b += P('M300,300 L330,250 L360,300 Z', fill='#e9bf3c') + C(330, 270, 8, '#e43f5a', sw=2)
    b += g(royal_egg(glow=True), 400, 430, 0.9)
    b += g(dusty(pose='sleep'), 430, 500, 1.1)
    return svg(b, 'Deep in the hidden tunnels, Dusty curls up around the Royal Blue Egg among the crew’s treasure and falls asleep')

def p_passage():
    b = R(0, 0, W, H, '#16203a', stroke=None) + stars(25, 23, 160)
    b += P('M0,0 L250,0 L300,140 L230,300 L290,460 L210,600 L0,600 Z', fill='#3a3840') + P('M800,0 L560,0 L520,160 L590,300 L520,460 L600,600 L800,600 Z', fill='#3a3840')
    b += P('M40,0 L200,120 L150,300 M760,0 L600,140 L650,320', stroke='#55535c', sw=4)
    b += waves(430, seed=19, rough=1.8)
    b += P('M250,600 L330,470 M560,600 L470,470', stroke='#cfe6f7', sw=5, extra='opacity="0.6"')
    deck = crew_on_deck(['yolko', 'mary', 'lonewolf'], x0=-110, step=50, s=0.46, yolko={'wing_up': True}, mary={'eyes': 'worried'}, lonewolf={'eyes': 'worried'})
    deck += g(chicken('norris', look=(2, -1)), 120, -36, 0.5) + g(chicken('sharko', hat=True, beak_open=True), 40, -40, 0.55)
    b += ship(400, 470, 0.85, crew=deck + g(chicken('lennon', eyes='worried'), 0, -262, 0.34))
    b += spray(270, 420, 14, 7) + spray(540, 420, 14, 8)
    return svg(b, 'All together, the crew steers the little ship through the narrow gap between towering rocks')

def p_clarence():
    b = R(0, 0, W, H, 'url(#night)', stroke=None) + stars(50, 29, 260) + moon(120, 90, 34)
    b += R(0, 330, W, 270, '#8a5a34', stroke=None)
    for i in range(6):
        b += P(f'M0,{360 + i*44} L800,{360 + i*44}', stroke='#6e4426', sw=3)
    b += g(crab(wave=True), 400, 430, 1.3)
    b += R(330, 300, 170, 46, '#f7ecd2', sw=3, rx=14) + T(415, 330, 'Ahoy, mateys!', 22, INK, 900)
    b += g(chicken('yolko', wing_up=True, beak_open=True, eyes='worried', look=(2, 0)), 200, 470, 0.9)
    b += g(chicken('lonewolf', wing_up=True, eyes='worried', look=(2, 0)), 90, 480, 0.75)
    b += g(chicken('norris', beak_open=True, look=(-2, 0)), 610, 490, 0.8, flip=True) + g(chicken('mary', look=(-2, 0)), 720, 480, 0.75, flip=True)
    return svg(b, 'Clarence the crab introduces himself and offers his claw – then snips it, and the chickens jump back')

# ---- 1.19.2: a picture on every page ---------------------------------------------------------------------
def bubble(x, y, text, size=24, w=None, tail=(0, 40)):
    w = w or max(120, len(text) * size * 0.55 + 40)
    h = size + 28
    out = R(x - w / 2, y - h / 2, w, h, '#f7ecd2', sw=3, rx=18)
    out += P(f'M{x - 14},{y + h/2 - 2} L{x + tail[0]},{y + h/2 + tail[1]} L{x + 12},{y + h/2 - 2} Z', fill='#f7ecd2', sw=3)
    out += R(x - 16, y + h / 2 - 5, 30, 6, '#f7ecd2', stroke=None)
    return out + T(x, y + size * 0.35, text, size, INK, 900)

def night(seed=1, moon_at=(660, 100), sea=420):
    return R(0, 0, W, H, 'url(#night)', stroke=None) + stars(50, seed) + (moon(*moon_at, 40) if moon_at else '') + waves(sea, seed=seed)

def deck_scene(bg='night'):
    """A close view of the Black-Feather's deck, for scenes on board."""
    b = R(0, 0, W, H, 'url(#night)' if bg == 'night' else 'url(#dawn)', stroke=None) + (stars(40, 31, 260) if bg == 'night' else '')
    b += R(0, 300, W, 300, '#8a5a34', stroke=None)
    for i in range(7):
        b += P(f'M0,{330 + i * 42} L800,{330 + i * 42}', stroke='#6e4426', sw=3)
    b += R(0, 284, W, 22, '#6b4428', sw=3) + ''.join(R(40 + i * 90, 250, 12, 40, '#6b4428', sw=2) for i in range(9))
    return b

def sea_chart(x, y, s=1.0, route=True):
    out = R(-110, -70, 220, 140, '#efe0b8', sw=3, rx=6)
    out += P('M-80,40 Q-60,-10 -20,0 Q10,10 20,-30 Q40,-50 80,-30', stroke='#7a9cc0', sw=3)
    for rx_, ry_ in ((-30, -30), (-6, -20), (10, 30), (40, 20), (-50, 10)):
        out += P(f'M{rx_ - 8},{ry_ + 6} L{rx_},{ry_ - 8} L{rx_ + 8},{ry_ + 6} Z', fill='#8a8178', sw=1.5)
    if route:
        out += P('M-90,50 Q-30,30 -10,-4 Q10,-30 90,-50', stroke='#c0392b', sw=3, extra='stroke-dasharray="8 6"') + T(80, -36, 'X', 22, '#c0392b', 900)
    out += C(-90, -50, 14, '#efe0b8', sw=2) + P('M-90,-62 L-90,-38 M-102,-50 L-78,-50', sw=2)
    return g(out, x, y, s)

def lantern(x, y, s=1.0):
    return g(C(0, 10, 60, '#ffd98a', stroke=None, extra='opacity="0.25"') + P('M-6,-30 L6,-30 L4,-22 L-4,-22 Z', fill='#3a2a1c') + R(-14, -22, 28, 40, '#f6c453', sw=2.5, rx=4)
             + P('M-14,-10 L14,-10 M-14,6 L14,6', stroke='#3a2a1c', sw=2) + R(-16, 18, 32, 6, '#3a2a1c', sw=2), x, y, s)

def big_ship(x, y, s=1.0, upside=False):
    """The Speckled Pearl: large and round."""
    hull = P('M-200,0 Q-200,90 0,100 Q200,90 200,0 Z', fill='#c9b59a') + P('M-190,30 Q0,60 190,30', stroke='#9e8a6e', sw=3) + T(0, 70, 'SPECKLED PEARL', 18, '#5a4636', 800)
    rig = R(-6, -200, 12, 200, '#7a5a3a', sw=2.5) + P('M0,-190 Q90,-140 80,-40 L0,-40 Z', fill='#efe8da') + P('M0,-190 Q-90,-140 -80,-40 L0,-40 Z', fill='#efe8da')
    rig += R(0, -226, 50, 28, '#111317', sw=2) + T(25, -205, '☠', 20, '#f4efe1', 400)
    return g(hull + rig, x, y, s, rot=180 if upside else 0)

def rowboat(x, y, s=1.0, crew=''):
    return g(crew + P('M-90,0 L90,0 Q80,34 40,40 L-40,40 Q-80,34 -90,0 Z', fill='#7a4a2a') + P('M-60,10 L-120,50 M60,10 L120,50', stroke='#6b4428', sw=6), x, y, s)

def island(x, y, s=1.0):
    out = E(0, 0, 220, 40, '#ecd29a') + P('M-40,-10 Q-30,-120 -10,-150', stroke='#7a5a3a', sw=10)
    for a in (-160, -120, -60, -20):
        r = math.radians(a)
        out += P(f'M-10,-150 Q{-10 + 50*math.cos(r)},{-170 + 30*math.sin(r)} {-10 + 90*math.cos(r):.0f},{-140 + 60*math.sin(r) + 40:.0f}', stroke='#5d8a3a', sw=9)
    return g(out, x, y, s)

def p_motor():
    b = R(0, 0, W, H, '#1c1714', stroke=None)
    b += P('M0,0 L800,0 L800,600 L0,600 Z M60,600 Q40,120 400,80 Q760,120 740,600 Z', fill='url(#cave)', extra='fill-rule="evenodd"')
    b += R(0, 440, W, 160, '#1d4a7a', stroke=None) + P('M0,470 q40,-10 80,0 t80,0 t80,0 t80,0 t80,0 t80,0 t80,0 t80,0 t80,0 t80,0', stroke='#7fb3e0', sw=3)
    deck = g(chicken('sharko', hat=True, eyes='closed'), 60, -40, 0.6) + g(chicken('norris'), 120, -36, 0.5) + g(chicken('lonewolf', wing_up=True), -100, -36, 0.5)
    b += ship(400, 450, 0.95, crew=deck)
    b += P('M560,470 q20,10 40,0 q20,-10 40,0', stroke='#cfe6f7', sw=3) + C(570, 480, 5, '#cfe6f7', stroke=None) + C(600, 486, 4, '#cfe6f7', stroke=None)
    b += bubble(520, 140, 'bock-bock!', 26, tail=(-30, 50)) + T(250, 140, 'shhh…', 30, '#f7ecd2', 800)
    return svg(b, 'The little ship slips silently out of the cave, Sharko on the poop deck trying very hard not to bock')

def p_stars():
    b = R(0, 0, W, H, 'url(#night)', stroke=None) + stars(110, 41, 400) + moon(130, 110, 44)
    for i in range(5):  # a few bright stars to steer by
        x, y = 470 + i * 60, 80 + (i % 2) * 40
        b += P(f'M{x},{y - 12} L{x + 4},{y - 4} L{x + 12},{y} L{x + 4},{y + 4} L{x},{y + 12} L{x - 4},{y + 4} L{x - 12},{y} L{x - 4},{y - 4} Z', fill='#fff3b0', stroke=None)
    b += P('M470,80 L530,120 L590,80 L650,120 L710,80', stroke='#fff3b0', sw=1.5, extra='opacity="0.6" stroke-dasharray="4 6"')
    b += waves(410, seed=43)
    wheel = g(C(0, -82, 26, 'none', stroke='#6b4428', sw=6) + ''.join(P(f'M0,-82 L{26*math.cos(a):.1f},{-82 + 26*math.sin(a):.1f}', stroke='#6b4428', sw=4) for a in [k * math.pi / 4 for k in range(8)]), 60, -10, 1)
    deck = wheel + g(chicken('norris', look=(2, -2)), 60, -36, 0.7) + g(chicken('sharko', hat=True, look=(2, -3)), -40, -40, 0.65)
    b += ship(380, 440, 1.0, crew=deck)
    b += T(600, 330, 'Steer by the stars!', 26, '#f7ecd2', 900)
    return svg(b, 'Chick-Norris steers with her feathery feet while Sharko follows the stars across the open sea')

def p_egg_found():
    b = R(0, 0, W, H, '#2e2620', stroke=None) + C(420, 260, 230, 'url(#moonGlow)', stroke=None)
    b += R(330, 380, 170, 100, '#55606b', sw=4, rx=8) + R(350, 396, 130, 70, '#2a2f35', sw=3)
    b += g(royal_egg(glow=True), 415, 300, 1.1)
    b += g(chicken('sharko', hat=True, wing_up=True, beak_open=True, look=(2, -2)), 250, 470, 1.0)
    b += g(chicken('mary', look=(-2, -2)), 600, 500, 0.8, flip=True)
    b += g(quail(captain=True, beak_open=True, look=(-2, 1)), 700, 110, 0.9, flip=True) + T(560, 70, 'SCREEEECH!', 32, '#ffe36b', 900, extra=f'stroke="{INK}" stroke-width="2"')
    return svg(b, 'In the dust lies the Royal Blue Egg. Sharko flaps up to grab it – just as a mocking screech comes from above')

def p_boxer():
    b = R(0, 0, W, H, '#2e2620', stroke=None)
    for i in range(9):
        b += P(f'M{i*100},0 L{i*100 - 30},600', stroke='#3d322a', sw=8)
    b += R(0, 160, W, 20, '#7b6a5c', sw=3)
    b += g(quail(captain=True, egg=True, look=(-2, 2)), 600, 130, 1.2, flip=True)
    fists = P('M70,-50 Q100,-70 110,-50', stroke='#f2e3c2', sw=10) + C(112, -50, 11, '#f2e3c2') + C(100, -78, 11, '#f2e3c2')
    b += g(chicken('norris', beak_open=True, look=(2, -2), extra_front=fists), 330, 500, 1.1)
    candle = R(70, -60, 22, 60, '#d6283a', sw=2.5, rx=4) + P('M81,-60 Q84,-74 92,-80', stroke='#c99a5b', sw=2.5) + C(93, -82, 5, '#ffd84d', stroke=None)
    b += g(chicken('mary', extra_front=candle, look=(2, -1)), 120, 500, 0.85)
    b += g(chicken('sharko', hat=True, look=(-2, 0)), 190, 470, 0.8, flip=True)
    b += bubble(330, 250, 'Say that to my beak!', 22, tail=(10, 60))
    return svg(b, 'Chick-Norris raises her feathery fists like a boxer, while Sharko stops Mary lighting another “candle”')

def p_escape():
    b = night(47, (120, 90), 440)
    b += P('M0,600 L0,250 Q160,240 300,300 L330,600 Z', fill='#5a4636') + C(250, 330, 46, '#1a1410')
    b += P('M210,300 L232,312 M270,296 L262,318 M216,356 L240,350', stroke='#a0522d', sw=4)
    b += g(quail(captain=True, egg=True, wing_up=True, beak_open=True), 420, 260, 1.0)
    b += big_ship(640, 470, 0.7)
    b += T(560, 120, "It never is, Captain!", 28, '#f7ecd2', 900)
    return svg(b, 'Speckle-Eye flaps out through a rusted hole in the wreck, the egg on his back, towards his big round ship')

def p_charts():
    b = deck_scene()
    b += R(190, 380, 420, 20, '#6b4428', sw=3) + sea_chart(400, 340, 1.3)
    b += g(chicken('norris', beak_open=True, look=(1, 2)), 200, 470, 0.9) + g(chicken('sharko', hat=True, look=(-1, 2)), 620, 470, 0.95, flip=True)
    b += g(chicken('yolko', wing_up=True), 90, 260, 0.6) + g(chicken('lonewolf'), 720, 260, 0.55, flip=True)
    b += bubble(420, 120, 'We can go where they can’t!', 24)
    return svg(b, 'Chick-Norris taps the sea chart: the little ship can take the narrow passage through the rocks')

def p_belly_up():
    b = R(0, 0, W, H, 'url(#dusk)', stroke=None) + waves(360, seed=51)
    b += big_ship(560, 380, 0.55, upside=True)
    b += R(60, 180, 180, 40, '#6b4428', sw=3, rx=4) + R(144, 220, 12, 380, '#6b4428', sw=3)
    b += g(chicken('lennon', wing_up=True, beak_open=True, look=(2, 0)), 150, 160, 0.8)
    b += bubble(330, 90, 'Belly-up!', 30, tail=(-60, 40))
    return svg(b, 'From the crow’s nest Lennon points: the Speckled Pearl is floating upside down')

def p_overboard():
    b = R(0, 0, W, H, '#20314f', stroke=None) + stars(30, 53, 220) + waves(300, seed=55)
    b += R(0, 430, W, 170, '#7a4a2a', sw=3) + R(0, 420, W, 18, '#6b4428', sw=3)
    for i, n in enumerate(['mary', 'yolko', 'sharko', 'lonewolf']):
        b += g(chicken(n, look=(2, -1), hat=(n == 'sharko'), eyes='worried' if n != 'sharko' else 'open'), 120 + i * 120, 420, 0.75)
    b += g(quail(captain=True, wet=True, wing_up=True, beak_open=True), 640, 320, 0.7, flip=True) + P('M590,340 q20,-12 40,0 q20,12 40,0', stroke='#cfe6f7', sw=4)
    b += bubble(380, 90, 'Bird overboard!', 30)
    return svg(b, 'Bird overboard! The crew rush to the rail as Speckle-Eye splashes helplessly in the waves')

def p_deck_talk():
    b = deck_scene()
    b += E(470, 520, 70, 14, '#6e9ccf', stroke=None, extra='opacity="0.6"')
    b += g(quail(captain=True, wet=True, look=(-2, -1)), 470, 470, 1.1, flip=True)
    b += g(chicken('sharko', hat=True, look=(2, 1)), 250, 470, 1.0)
    for i, n in enumerate(['norris', 'mary', 'yolko']):
        b += g(chicken(n, look=(1, 1)), 640 + i * 55, 290, 0.5, flip=True)
    b += bubble(260, 150, 'I couldn’t let you drown, old bird.', 22)
    return svg(b, 'A soggy Captain Speckle-Eye lies on the deck while Sharko hops down to talk to him')

def p_stranded():
    b = night(57, (680, 90), 360)
    b += P('M440,420 L470,330 L560,310 L640,340 L680,420 Z', fill='#4c4a50')
    for i, pale in enumerate((False, True, False)):
        b += g(quail(pale=pale, wet=True, look=(-2, 0)), 500 + i * 55, 330, 0.55, flip=True)
    b += ship(180, 420, 0.75, crew=g(chicken('lonewolf', wing_up=True), 90, -36, 0.55) + g(chicken('sharko', hat=True), -10, -36, 0.5))
    b += P('M300,380 L470,340', stroke='#8a5a34', sw=10) + P('M300,380 L470,340', sw=2)
    return svg(b, 'Speckle-Eye’s soggy crew waits on a rock until Lone-Wolf lowers the plank for them')

def p_brig():
    b = R(0, 0, W, H, '#3a2c22', stroke=None) + lantern(110, 120)
    for i in range(8):
        b += P(f'M0,{i*80} L800,{i*80}', stroke='#4a3828', sw=4)
    b += R(330, 150, 400, 340, '#2a1f18', sw=4)
    for i, (pale, cap) in enumerate(((False, True), (True, False), (False, False))):
        b += g(quail(captain=cap, pale=pale, tied=True, look=(-2, 0)), 420 + i * 110, 430, 0.8)
    for i in range(9):
        b += R(340 + i * 45, 150, 10, 340, '#5e5047', sw=2)
    b += R(330, 140, 400, 16, '#5e5047', sw=3)
    b += g(chicken('mary', beak_open=True, look=(2, 0)), 200, 520, 1.0)
    b += g(R(-8, -20, 16, 40, '#c9a227', sw=2) + C(0, -28, 12, 'none', stroke='#c9a227', sw=5), 300, 300, 1.0)
    b += bubble(220, 300, 'No better than you deserve!', 20, w=290, tail=(-30, 50))
    return svg(b, 'The quails are tied up and led into the brig, and Mary locks the heavy wooden door')

def p_glisten():
    b = R(0, 0, W, H, '#20314f', stroke=None) + stars(30, 61, 220) + moon(660, 80, 30) + waves(300, seed=63)
    b += E(520, 470, 60, 26, '#fff3b0', stroke=None, extra='opacity="0.5"') + E(520, 470, 26, 12, '#ffe27a', stroke=None, extra='opacity="0.8"')
    for x, y in ((480, 440), (560, 452), (520, 420)):
        b += P(f'M{x},{y - 10} L{x + 3},{y - 3} L{x + 10},{y} L{x + 3},{y + 3} L{x},{y + 10} L{x - 3},{y + 3} L{x - 10},{y} L{x - 3},{y - 3} Z', fill='#fff3b0', stroke=None)
    rope = P('M90,-60 Q130,-20 150,40', stroke='#c99a5b', sw=4) + P('M150,40 q8,10 0,18 q-8,4 -10,-4', stroke='#9aa3ad', sw=4)
    b += ship(200, 370, 0.85, crew=g(chicken('mary', extra_front=rope, look=(2, 2)), 50, -36, 0.75) + g(chicken('sharko', hat=True, wing_up=True, beak_open=True), -60, -40, 0.6))
    b += bubble(470, 120, "It's shallow here!", 26, tail=(-80, 60))
    return svg(b, 'Something glistens under the waves. Mary ties a hook to her rope and starts fishing')

def p_cabin():
    b = R(0, 0, W, H, '#4a3424', stroke=None) + lantern(400, 90, 1.2)
    for i in range(10):
        b += P(f'M{i*90},0 L{i*90},600', stroke='#3c2a1c', sw=4)
    b += C(690, 220, 60, '#20314f', sw=6) + stars(8, 65, 0) + P('M630,220 L750,220 M690,160 L690,280', stroke='#6b4428', sw=5)
    b += R(80, 380, 300, 24, '#6b4428', sw=3) + sea_chart(230, 330, 1.0)
    b += R(470, 380, 200, 110, '#7a4a2a', sw=3, rx=8) + P('M470,380 Q570,320 670,380', fill='#8a5a34') + g(royal_egg(glow=True), 570, 360, 0.55)
    b += g(chicken('norris', look=(1, 1)), 130, 500, 0.85) + g(chicken('sharko', hat=True, look=(1, 1)), 420, 500, 0.85)
    b += T(570, 540, 'Shh… keep it quiet!', 24, '#f7ecd2', 900)
    return svg(b, 'In the captain’s cabin Sharko hides the egg in a chest while Chick-Norris studies the charts')

def p_land_ahoy():
    b = R(0, 0, W, H, 'url(#dawn)', stroke=None) + waves(330, col='url(#daySea)', crest='#cde7f7', seed=67)
    b += island(600, 340, 0.8)
    b += ship(250, 440, 0.9, crew=g(chicken('lennon', wing_up=True, beak_open=True, look=(2, -1)), 0, -262, 0.36) + crew_on_deck(['yolko', 'mary', 'lonewolf'], x0=-110, step=50, s=0.46))
    b += bubble(330, 70, 'Land ahoy, Captain!', 26, tail=(-60, 50))
    return svg(b, 'Lennon spots land: a little island with a sandy beach grows on the horizon')

def p_dawn_worry():
    b = R(0, 0, W, H, 'url(#dawn)', stroke=None) + C(110, 120, 34, '#fff4c4', stroke=None, extra='opacity="0.5"') + C(700, 360, 60, '#ffd27a', stroke=None, extra='opacity="0.8"')
    b += waves(360, col='url(#daySea)', crest='#cde7f7', seed=71)
    b += ship(380, 440, 0.95, crew=g(chicken('lennon', wing_up=True, beak_open=True, look=(-2, -2)), 0, -262, 0.36)
              + crew_on_deck(['norris', 'mary', 'yolko', 'lonewolf'], x0=-120, step=48, s=0.46, norris={'eyes': 'worried'}, mary={'eyes': 'worried'}, yolko={'eyes': 'worried'}, lonewolf={'eyes': 'worried'}))
    b += bubble(560, 120, 'The sun is coming up!', 26, tail=(-80, 60))
    return svg(b, 'The moon is setting and the sky is getting light – and the crew are still far from home')

def p_dusty_pacing():
    b = R(0, 0, W, H, 'url(#dawn)', stroke=None) + R(0, 400, W, 200, '#8a6a46', stroke=None)
    b += house_on_cliff(160, 300, 0.85, lit=False) + coop(560, 400, 1.0)
    b += R(536, 370, 48, 60, '#1a120c', sw=3, rx=4)
    for x in range(250, 460, 40):
        b += E(x, 540, 6, 4, '#3a2a1c', stroke=None) + E(x + 14, 548, 6, 4, '#3a2a1c', stroke=None)
    b += g(dusty(look=(-3, -2), mood='worried'), 420, 500, 0.85)
    b += T(560, 230, 'Come home soon…', 28, '#7a2a1d', 900)
    return svg(b, 'Dusty paces up and down beside the empty coop, glancing at the house as the sky gets lighter')

def p_tunnel_home():
    b = R(0, 0, W, H, '#2a211a', stroke=None)
    b += P('M120,600 L260,120 L540,120 L680,600 Z', fill='#4a3a2c') + C(400, 90, 70, '#f6c88b', stroke=None, extra='opacity="0.7"')
    for i in range(7):
        y = 560 - i * 66
        w = 260 - i * 24
        b += R(400 - w, y, w * 2, 20, '#6b5440', sw=2.5)
    names = ['sharko', 'norris', 'mary', 'yolko', 'lennon', 'lonewolf']
    for i, n in enumerate(names):
        b += g(chicken(n, pose='hop', hat=(n == 'sharko'), look=(0, -2)), 400 + (i % 2) * 60 - 30, 160 + i * 66, 0.65 - i * 0.02 + 0.12)
    b += T(400, 50, 'Hurry up the tunnel!', 28, '#f7ecd2', 900)
    return svg(b, 'The flock hurries back up the long, narrow tunnel towards the coop, with daylight at the top')

def p_dragging():
    b = R(0, 0, W, H, '#6e4a32', stroke=None)
    for i in range(10):
        b += P(f'M{i*90},0 L{i*90},420', stroke='#5a3a26', sw=5)
    b += P('M0,100 L800,60', stroke='#f6c88b', sw=60, extra='opacity="0.25"')
    b += R(0, 420, W, 180, '#8a6a46', stroke=None)
    for i in range(6):
        b += R(i * 140, 430, 130, 30, '#9a7a56', sw=2)
    b += R(560, 470, 150, 40, '#1a120c', sw=3) + g(R(-75, -8, 150, 16, '#9a7a56', sw=2), 640, 455, 1, rot=-18)
    b += g(royal_egg(glow=True), 420, 470, 0.6)
    b += g(dusty(look=(3, 0)), 270, 470, 0.85)
    b += P('M330,490 Q370,500 395,480', stroke='#1c1a1b', sw=12)
    return svg(b, 'Dusty pads into the barn, dragging the glittering egg towards a loose floorboard')

NEW_PAGES = {
    "Each chicken quickly takes her place": ('18-motor.svg', p_motor),
    "The night is dark and the ship glistens": ('19-stars.svg', p_stars),
    "Sharko taps Mary on the back": ('20-egg-found.svg', p_egg_found),
    "Chick-Norris steps forward": ('21-boxer.svg', p_boxer),
    '"It never is, Captain!"': ('22-escape.svg', p_escape),
    "As Lone-Wolf pulls in the plank": ('23-charts.svg', p_charts),
    "Captain Sharko scratches impatiently": ('24-belly-up.svg', p_belly_up),
    "Captain Sharko calls to Chick-Norris": ('25-overboard.svg', p_overboard),
    "Captain Speckle-Eye collapses": ('26-deck-talk.svg', p_deck_talk),
    '"I notice you still didn': ('27-stranded.svg', p_stranded),
    "Sharko is a kindly captain": ('28-brig.svg', p_brig),
    "But they are in luck": ('29-glisten.svg', p_glisten),
    '"Keep it quiet!': ('30-cabin.svg', p_cabin),
    "Lennon shouts down from the crow": ('31-land-ahoy.svg', p_land_ahoy),
    "Back on the ship, the crew is excited": ('32-dawn-worry.svg', p_dawn_worry),
    '"They must get home soon,"': ('33-dusty-pacing.svg', p_dusty_pacing),
    "The sun is rising quickly": ('34-tunnel-home.svg', p_tunnel_home),
    "As he wonders, Dusty slowly pads away": ('35-dragging.svg', p_dragging),
}

PICTURES = {
    'cover.svg': cover, '01-coop.svg': p_coop, '02-hatch.svg': p_hatch, '03-cave.svg': p_cave, '04-sail.svg': p_sail, '05-newspaper.svg': p_paper,
    '06-rocks.svg': p_rocks, '07-wreck.svg': p_wreck, '08-boom.svg': p_boom, '09-speckle-eye.svg': p_speckle, '10-rescue.svg': p_rescue,
    '11-fishing.svg': p_fishing, '16-passage.svg': p_passage, '17-clarence.svg': p_clarence, '12-beach.svg': p_beach, '13-shutters.svg': p_shutters, '14-dawn.svg': p_dawn, '15-treasure.svg': p_treasure,
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    PICTURES.update({name: fn for name, fn in NEW_PAGES.values()})
    for name, fn in PICTURES.items():
        with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
            f.write(fn())
    print(f'{len(PICTURES)} pictures written to {os.path.normpath(OUT)}')
