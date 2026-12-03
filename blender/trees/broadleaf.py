"""Every remaining species from one parametric builder.

Run in Blender 5.3 via exec with __file__ set and SPECIES set to one key of SPECIES_DEFS
(see blender/README.md). Exports Desktop/CryptoForest/export/<key>.glb with
<prefix>_wood, <prefix>_canopy, <prefix>_leaves (and <prefix>_glow when the species has one).
BUILD_ONLY=True in the exec globals skips the export.
"""
import bisect
import os

exec(open(os.path.join(os.path.dirname(__file__), "_common.py"), encoding="utf-8").read())

SPECIES_DEFS = {
    # Cardano: windswept bonsai pine with flat cloud pads
    "ada_bonsai": dict(prefix="ada", seed=17, height=2.2, lean=(0.9, 0.2), trunk_r=0.42, limbs=6, reach=(1.6, 2.6),
                       rise=(2.6, 3.8), subs=0, pad=True, pad_r=(0.8, 1.1), pad_flat=0.32, sprite="needle",
                       leaf=((0.06, 0.20, 0.14), (0.16, 0.42, 0.30), (0.36, 0.62, 0.46)), cards=900,
                       card=(0.22, 0.32), bark=((0.20, 0.14, 0.10), (0.42, 0.32, 0.24))),
    # pink blossom (cherry): broad, low, airy crown
    "cherry_blossom": dict(prefix="cherry", seed=8, height=1.9, lean=(0.2, 0.1), trunk_r=0.40, limbs=6, reach=(2.4, 3.3),
                           rise=(3.4, 4.4), subs=2, pad=False, blob_r=(0.9, 1.3), sprite="blossom",
                           leaf=((0.62, 0.22, 0.36), (0.92, 0.48, 0.62), (1.0, 0.74, 0.82)), cards=1900,
                           card=(0.22, 0.34), bark=((0.16, 0.10, 0.10), (0.36, 0.25, 0.24))),
    # wisteria: rounded crown dripping with lilac racemes
    "wisteria": dict(prefix="wist", seed=4, height=2.0, lean=(0.1, 0.0), trunk_r=0.36, limbs=6, reach=(2.0, 2.8),
                     rise=(3.4, 4.2), subs=2, pad=False, blob_r=(0.8, 1.1), sprite="oval",
                     leaf=((0.16, 0.30, 0.12), (0.30, 0.48, 0.18), (0.46, 0.60, 0.24)), cards=900, card=(0.2, 0.3),
                     hang=dict(n=220, length=(0.9, 1.8), sprite="blossom",
                               col=((0.42, 0.30, 0.78), (0.70, 0.56, 0.95), (0.92, 0.84, 1.0))),
                     bark=((0.16, 0.12, 0.12), (0.36, 0.28, 0.26))),
    # weeping willow: tall dome, long hanging curtains
    "willow": dict(prefix="willow", seed=12, height=2.8, lean=(0.1, 0.1), trunk_r=0.42, limbs=6, reach=(2.0, 3.0),
                   rise=(4.4, 5.6), subs=2, pad=False, blob_r=(0.7, 1.0), sprite="lance",
                   leaf=((0.30, 0.42, 0.18), (0.56, 0.70, 0.34), (0.74, 0.84, 0.50)), cards=700, card=(0.26, 0.36),
                   hang=dict(n=260, length=(2.2, 4.2), sprite="lance",
                             col=((0.32, 0.46, 0.20), (0.58, 0.72, 0.36), (0.78, 0.88, 0.52))),
                   bark=((0.18, 0.15, 0.11), (0.38, 0.32, 0.24))),
    # ginkgo: upright oval crown of golden fans
    "ginkgo": dict(prefix="ginkgo", seed=5, height=3.0, lean=(0.0, 0.1), trunk_r=0.34, limbs=7, reach=(1.2, 2.0),
                   rise=(4.4, 6.6), subs=2, pad=False, blob_r=(0.9, 1.2), sprite="fan",
                   leaf=((0.62, 0.42, 0.08), (0.92, 0.72, 0.22), (1.0, 0.90, 0.48)), cards=1900, card=(0.24, 0.34),
                   bark=((0.20, 0.16, 0.11), (0.40, 0.33, 0.24))),
    # autumn maple: round crown in oranges and reds
    "maple": dict(prefix="maple", seed=9, height=2.4, lean=(0.1, -0.1), trunk_r=0.38, limbs=6, reach=(1.8, 2.6),
                  rise=(4.0, 5.2), subs=2, pad=False, blob_r=(1.0, 1.3), sprite="star",
                  leaf=((0.58, 0.16, 0.08), (0.90, 0.42, 0.14), (1.0, 0.70, 0.30)), cards=1900, card=(0.26, 0.38),
                  bark=((0.18, 0.12, 0.09), (0.38, 0.28, 0.21))),
}

KEY = globals().get("SPECIES", "cherry_blossom")
P = SPECIES_DEFS[KEY]
PRE = P["prefix"]
R = random.Random(P["seed"])
setup(KEY, PRE)

# ---------------------------------------------------------------- leaf sprites
SPRITES = {
    "oval": lambda x, y: abs(x) < 0.40 * math.sin(math.pi * min(1, y ** 0.85)) and 0.04 < y < 0.98,
    "lance": lambda x, y: abs(x) < 0.16 * math.sin(math.pi * y) and 0.02 < y < 0.99,
    "needle": lambda x, y: any(abs((x - 0.0) * math.cos(a) - (y - 0.15) * math.sin(a)) < 0.035
                               and 0 < (x * math.sin(a) + (y - 0.15) * math.cos(a)) < 0.82
                               for a in (-0.9, -0.45, 0, 0.45, 0.9)),
    "fan": lambda x, y: (y < 0.35 and abs(x) < 0.03) or (0.3 < y < 0.95 and abs(math.atan2(x, y - 0.2)) < 0.85
                                                         and math.hypot(x, y - 0.2) < 0.75
                                                         and not (abs(x) < 0.04 and y > 0.75)),
    "star": lambda x, y: math.hypot(x, y - 0.5) < 0.22 + 0.24 * max(0, math.cos(5 * math.atan2(x, y - 0.5))) ** 2,
    "blossom": lambda x, y: math.hypot(x, y - 0.5) < 0.18 + 0.27 * abs(math.cos(2.5 * math.atan2(x, y - 0.5))) ** 0.7,
}


def sprite(kind):
    name = f"sprite_{kind}"
    S = 128
    img = bpy.data.images.get(name) or bpy.data.images.new(name, S, S, alpha=True)
    inside = SPRITES[kind]
    px = [0.0] * (S * S * 4)
    for j in range(S):
        for i in range(S):
            x, y = (i + 0.5) / S - 0.5, (j + 0.5) / S
            k = (j * S + i) * 4
            ok = inside(x, y)
            shade = 1.0 - 0.22 * math.exp(-(x / 0.02) ** 2) if kind not in ("blossom", "star") else \
                0.78 + 0.22 * min(1, math.hypot(x, y - 0.5) / 0.3)
            px[k:k + 4] = [shade] * 3 + [1.0 if ok else 0.0]
    img.pixels = px
    img.pack()
    return img


# ---------------------------------------------------------------- skeleton
H, TR = P["height"], P["trunk_r"]
top = Vector((P["lean"][0] * H * 0.4, P["lean"][1] * H * 0.4, H))
trunk = path(Vector((0, 0, -0.5)), top, 8, sag=-0.2 if P["pad"] else 0, wob=0.14 if P["pad"] else 0.06, seed=P["seed"])
B, tips = [(trunk, lambda t: TR * (1.25 - 0.55 * t) + TR * 1.2 * max(0, 0.18 - t) * 5)], []
for k in range(5):
    a = k / 5 * math.tau + R.uniform(-0.3, 0.3)
    s = Vector((math.cos(a) * TR * 0.5, math.sin(a) * TR * 0.5, 0.35))
    L = R.uniform(1.0, 1.5) * TR / 0.4
    B.append((path(s, Vector((math.cos(a) * L, math.sin(a) * L, -0.3)), 5, sag=0.08, wob=0.08, seed=P["seed"] + k),
              taper(TR * 0.7, 0.05, 0.6)))
limbs = []
for k in range(P["limbs"]):
    a = k / P["limbs"] * math.tau + R.uniform(-0.35, 0.35)
    s = trunk[R.randint(5, 8)]
    reach = R.uniform(*P["reach"])
    e = Vector((top.x + math.cos(a) * reach, top.y + math.sin(a) * reach, R.uniform(*P["rise"])))
    if P["pad"]:  # bonsai: three tiers of horizontal limbs, widest at the bottom
        tier = k % 3
        reach = (2.3, 1.7, 1.0)[tier] * R.uniform(0.9, 1.1)
        a = (k * 2.4) + R.uniform(-0.2, 0.2)
        e = Vector((top.x + math.cos(a) * reach, top.y + math.sin(a) * reach, (1.9, 2.8, 3.6)[tier] + R.uniform(-.1, .1)))
    pts = path(s, e, 8, sag=0.4 if not P["pad"] else -0.2, wob=0.18, seed=P["seed"] * 7 + k)
    B.append((pts, taper(TR * 0.62, 0.06)))
    limbs.append(pts)
    tips.append(e)
for li, pts in enumerate(limbs):
    for j in range(P["subs"]):
        i = R.randint(4, 7)
        d = ((pts[i] - pts[i - 1]).normalized() + Vector((R.uniform(-.9, .9), R.uniform(-.9, .9), R.uniform(0.2, 0.9)))).normalized()
        e = pts[i] + d * R.uniform(0.9, 1.6)
        B.append((path(pts[i], e, 4, wob=0.15, seed=P["seed"] * 11 + li * 5 + j), taper(TR * 0.2, 0.03)))
        tips.append(e)
if P["pad"]:  # crown pad on the apex
    apex = top + Vector((0.2, 0, 1.9))
    B.append((path(top, apex, 5, wob=0.2, seed=99), taper(TR * 0.5, 0.08)))
    tips.append(apex)
wood = bake(f"{PRE}_wood", add_curve(f"{PRE}_wood_curve", B, res=3, ures=5))
displace(wood, lambda p: noise.noise(Vector((p.x * 4, p.y * 4, p.z * 0.5))) * 0.05)
apply_decimate(wood, 0.6)

# ---------------------------------------------------------------- canopy volume
mb = bpy.data.metaballs.new(f"{PRE}_canopy_mb")
mb.resolution, mb.threshold = 0.22 if P["pad"] else 0.3, 0.6
for t in tips:
    if P["pad"]:
        el = mb.elements.new(type='ELLIPSOID')
        el.co = t + Vector((0, 0, 0.15))
        el.radius = R.uniform(*P["pad_r"]) * (1.15 - 0.12 * (t.z - 1.9))
        el.size_x, el.size_y, el.size_z = 1.0, 1.0, P["pad_flat"]
    else:
        for _ in range(5):
            el = mb.elements.new()
            el.co = t + Vector((R.uniform(-.9, .9), R.uniform(-.9, .9), R.uniform(-0.2, 0.8)))
            el.radius = R.uniform(*P["blob_r"]) * 0.8
mbo = link(bpy.data.objects.new(f"{PRE}_canopy_mb", mb))
canopy = bake(f"{PRE}_canopy", mbo)
displace(canopy, lambda p: noise.noise(p * 1.1) * (0.12 if P["pad"] else 0.32) + noise.noise(p * 3.0) * 0.1)
apply_decimate(canopy, 0.5)
for p in canopy.data.polygons:
    p.use_smooth = True
canopy.data.calc_loop_triangles()

# ---------------------------------------------------------------- leaf cards
cards = bmesh.new()
uvl = cards.loops.layers.uv.new("UVMap")
card_col = []
D, M, L = P["leaf"]
SUN = Vector((-0.4, -0.5, 0.75)).normalized()
CEN = sum(tips, Vector()) / len(tips)


def card(p, z, size, col):
    x = z.cross(Vector((0, 0, 1)))
    if x.length < 1e-3:
        x = Vector((1, 0, 0))
    x.normalize()
    y = z.cross(x)
    rot = R.uniform(0, math.tau)
    xr, yr = x * math.cos(rot) + y * math.sin(rot), y * math.cos(rot) - x * math.sin(rot)
    q = [p - xr * size * .5, p + xr * size * .5, p + xr * size * .5 + yr * size, p - xr * size * .5 + yr * size]
    f = cards.faces.new([cards.verts.new(c) for c in q])
    for lp, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        lp[uvl].uv = uv
    card_col.append(col)


tris, vs = canopy.data.loop_triangles, canopy.data.vertices
acc, total = [], 0.0
for t in tris:
    total += t.area
    acc.append(total)
for _ in range(P["cards"]):
    t = tris[bisect.bisect_left(acc, R.uniform(0, total))]
    a, b, c = (vs[k].co for k in t.vertices)
    u, w = R.random(), R.random()
    if u + w > 1:
        u, w = 1 - u, 1 - w
    base, nrm = a + (b - a) * u + (c - a) * w, t.normal.copy()
    sun = max(0, (base - CEN).normalized().dot(SUN))
    for _ in range(4):
        p = base + nrm * R.uniform(-0.04, 0.2) + Vector((R.uniform(-.25, .25), R.uniform(-.25, .25), R.uniform(-.15, .15)))
        z = (nrm + Vector((R.uniform(-.8, .8), R.uniform(-.8, .8), R.uniform(-.2, .8)))
             + Vector((0, 0, 1.6 if P["pad"] else 0))).normalized()
        col = lerp(D, M, min(1, 0.3 + sun * 0.9))
        col = lerp(col, L, max(0, sun - 0.4) * 1.4 + (0.25 if R.random() < 0.12 else 0))
        card(p, z, R.uniform(*P["card"]) * 1.25, [min(1, v * R.uniform(0.9, 1.08)) for v in col])
n_canopy_cards = len(card_col)

leaves = mesh_from_bm(f"{PRE}_leaves", cards)
paint(leaves, lambda p: card_col[p.index])

hang = P.get("hang")
if hang:  # hanging strands: willow curtains or wisteria racemes, as a second card mesh
    hb = bmesh.new()
    huv = hb.loops.layers.uv.new("UVMap")
    hcol = []
    lower = [t for t in tris if t.normal.z < 0.35]
    hacc, htot = [], 0.0
    for t in lower:
        htot += t.area
        hacc.append(htot)
    hd, hm, hl = hang["col"]
    for _ in range(hang["n"]):
        t = lower[bisect.bisect_left(hacc, R.uniform(0, htot))]
        a, b, c = (vs[k].co for k in t.vertices)
        p = (a + b + c) / 3 + t.normal * 0.05
        length = R.uniform(*hang["length"])
        steps = max(3, int(length / 0.16))
        drift = Vector((R.uniform(-.1, .1), R.uniform(-.1, .1), 0))
        for s_i in range(steps):
            f = s_i / steps
            q = p + drift * f * length + Vector((0, 0, -length * f))
            width = (0.22 * (1 - f * 0.7)) if KEY == "wisteria" else 0.16
            for side in (0, 1):
                z = Vector((math.cos(side * 1.57 + s_i), math.sin(side * 1.57 + s_i), 0))
                x = z.cross(Vector((0, 0, 1))).normalized()
                vs4 = [q - x * width, q + x * width, q + x * width + Vector((0, 0, 0.2)), q - x * width + Vector((0, 0, 0.2))]
                face = hb.faces.new([hb.verts.new(v) for v in vs4])
                for lp, uv in zip(face.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
                    lp[huv].uv = uv
                col = lerp(hd, hm, R.uniform(0.2, 1.0)) if f > 0.15 else hd
                if KEY == "wisteria":
                    col = lerp(hl, hd, f ** 0.7)  # racemes fade from pale to deep violet at the tips
                hcol.append([min(1, v * R.uniform(0.92, 1.06)) for v in col])
    hang_ob = mesh_from_bm(f"{PRE}_hang", hb)
    paint(hang_ob, lambda p: hcol[p.index])


def bark_col(p):
    g = noise.noise(p.center * Vector((3, 3, 0.6))) * 0.5 + 0.5
    return [v * 0.7 for v in lerp(P["bark"][0], P["bark"][1], g)]


def canopy_col(p):
    sun = max(0, (p.center - CEN).normalized().dot(SUN))
    return [v * 0.55 for v in lerp(D, M, min(1, 0.1 + sun * 0.7))]


paint(wood, bark_col)
paint(canopy, canopy_col)
mats = {
    f"{PRE}_wood": mat_vc(f"{PRE}_bark", (1, 1, 1), 0.92),
    f"{PRE}_canopy": mat_vc(f"{PRE}_canopy", (1, 1, 1), 0.9),
    f"{PRE}_leaves": mat_vc(f"{PRE}_leaves", (1, 1, 1), 0.7, alpha_img=sprite(P["sprite"])),
}
if hang:
    mats[f"{PRE}_hang"] = mat_vc(f"{PRE}_hang", (1, 1, 1), 0.7, emit=0.15 if KEY == "wisteria" else 0,
                                 alpha_img=sprite(hang["sprite"]))
assign(mats)
NAMES = list(mats)

if not globals().get("BUILD_ONLY"):
    export(NAMES, f"{KEY}.glb")
