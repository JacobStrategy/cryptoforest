"""Ethereum: the crystal tree. A short twisted trunk carrying a crown of violet shards.

Run in Blender 5.3 via exec with __file__ set (see blender/README.md).
Exports Desktop/CryptoForest/export/eth_crystal.glb with eth_wood, eth_crystals, eth_glow.
BUILD_ONLY=True in the exec globals skips the export.
"""
import os

exec(open(os.path.join(os.path.dirname(__file__), "_common.py"), encoding="utf-8").read())

R = random.Random(2015)
setup("eth_crystal")

# ---------------------------------------------------------------- skeleton
B, tips = [], []
top = Vector((0.1, 0.05, 2.5))
trunk = path(Vector((0, 0, -0.5)), top, 8, wob=0.10, seed=3)
B.append((trunk, lambda t: 0.62 + 0.6 * max(0, 0.25 - t) * 4 - 0.28 * t))
for k in range(6):  # roots
    a = k / 6 * math.tau + R.uniform(-0.25, 0.25)
    s = Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.5))
    L = R.uniform(1.2, 1.7)
    B.append((path(s, Vector((math.cos(a) * L, math.sin(a) * L, -0.3)), 6, sag=0.1, wob=0.08, seed=20 + k),
              taper(0.42, 0.06, 0.6)))
bough_pts = []
for k in range(5):  # boughs that fork up into the crown
    a = k / 5 * math.tau + R.uniform(-0.3, 0.3)
    s = top + Vector((0, 0, R.uniform(-0.7, 0.0)))
    reach = R.uniform(1.7, 2.5)
    e = Vector((math.cos(a) * reach, math.sin(a) * reach, R.uniform(4.2, 5.0)))
    pts = path(s, e, 8, sag=0.35, wob=0.16, seed=40 + k)
    B.append((pts, taper(0.36, 0.07)))
    bough_pts.append(pts)
    tips.append(e)
    for j in range(2):
        i = R.randint(4, 6)
        d = ((pts[i] - pts[i - 1]).normalized() + Vector((R.uniform(-1, 1), R.uniform(-1, 1), 0.6))).normalized()
        e2 = pts[i] + d * R.uniform(0.9, 1.5)
        B.append((path(pts[i], e2, 4, wob=0.15, seed=60 + k * 3 + j), taper(0.12, 0.03)))
        tips.append(e2)
wood = bake("eth_wood", add_curve("eth_wood_curve", B, res=3, ures=5))
displace(wood, lambda p: noise.noise(Vector((p.x * 4, p.y * 4, p.z * 0.6))) * 0.05)
apply_decimate(wood, 0.6)

# ---------------------------------------------------------------- crystals
LILAC, VIOLET, INDIGO, ICE = (0.72, 0.52, 1.0), (0.48, 0.28, 0.95), (0.24, 0.14, 0.64), (0.86, 0.80, 1.0)
cbm = bmesh.new()
col_of_face = {}


def crystal(bm, base, axis, length, radius, sides=6):
    """Hexagonal bipyramid shard: short foot, long prism, sharp tip."""
    axis = axis.normalized()
    x = axis.cross(Vector((0.3, 0.2, 1)).normalized())
    if x.length < 1e-3:
        x = Vector((1, 0, 0))
    x.normalize()
    y = axis.cross(x)
    rot = R.uniform(0, math.tau)
    rings = []
    for h, rr in ((0.12, 1.0), (0.68, 0.92)):
        ring = []
        for i in range(sides):
            a = rot + i / sides * math.tau
            ring.append(bm.verts.new(base + axis * (length * h) + (x * math.cos(a) + y * math.sin(a)) * radius * rr))
        rings.append(ring)
    foot, tip = bm.verts.new(base), bm.verts.new(base + axis * length)
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces.append(bm.faces.new((foot, rings[0][j], rings[0][i])))
        faces.append(bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i])))
        faces.append(bm.faces.new((rings[1][i], rings[1][j], tip)))
    return faces


CEN, RAD = Vector((0.1, 0.1, 4.7)), Vector((2.9, 2.9, 1.9))
anchors = list(tips)
for _ in range(80):  # fill the crown shell so the silhouette reads as one rounded cluster
    while True:
        p = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))
        if 0.3 < p.length <= 1:
            break
    anchors.append(CEN + Vector((p.x * RAD.x, p.y * RAD.y, p.z * RAD.z)) * 0.85)
shards = []
for p in anchors:
    out = (p - CEN)
    out = Vector((out.x / RAD.x, out.y / RAD.y, out.z / RAD.z))
    n = R.randint(2, 4)
    for _ in range(n):
        axis = out.normalized() * 1.4 + Vector((R.uniform(-.55, .55), R.uniform(-.55, .55), R.uniform(0.0, 0.5)))
        L = R.uniform(0.7, 1.6) * (1.15 if out.z > 0.3 else 1.0)
        base = p - axis.normalized() * L * 0.25
        fs = crystal(cbm, base, axis, L, L * R.uniform(0.13, 0.19))
        shade = R.random()
        c = lerp(INDIGO, VIOLET, min(1, shade * 2)) if shade < 0.5 else lerp(VIOLET, LILAC, (shade - 0.5) * 2)
        if R.random() < 0.05:
            c = ICE
        shards.append((fs, c, out.z))
bmesh.ops.recalc_face_normals(cbm, faces=list(cbm.faces))
# record colours by face index before the bmesh is written out
cbm.faces.index_update()
face_col = {}
for fs, c, oz in shards:
    for f in fs:
        top_lit = 0.12 * max(0, f.normal.z) + 0.08 * max(0, oz)
        face_col[f.index] = [min(1, v * (0.82 + top_lit + 0.18 * max(0, f.normal.dot(Vector((-0.4, -0.5, 0.75)).normalized())))) for v in c]
crystals = mesh_from_bm("eth_crystals", cbm)
for p in crystals.data.polygons:
    p.use_smooth = False
paint(crystals, lambda p: face_col[p.index])

# ---------------------------------------------------------------- glow: seams up the trunk and a few root crystals
G = []
for k in range(4):
    a0 = k / 4 * math.tau
    pts = []
    for i in range(16):
        t = i / 15
        z = -0.2 + t * 2.6
        c = trunk[min(8, int((z + 0.5) / 3.0 * 8))]
        r = 0.6 + 0.6 * max(0, 0.25 - (z + 0.5) / 3.0) * 4 - 0.28 * (z + 0.5) / 3.0 + 0.02
        a = a0 + t * 1.6 + noise.noise(Vector((k, t * 3, 1))) * 0.3
        pts.append(Vector((c.x + math.cos(a) * r, c.y + math.sin(a) * r, z)))
    G.append((pts, lambda t: 0.012 + 0.006 * math.sin(math.pi * t)))
glow = bake("eth_glow", add_curve("eth_glow_curve", G, res=1, ures=3))
gbm = bmesh.new()
gbm.from_mesh(glow.data)
for k in range(7):
    a = R.uniform(0, math.tau)
    d = R.uniform(0.9, 1.6)
    crystal(gbm, Vector((math.cos(a) * d, math.sin(a) * d, -0.35)),
            Vector((math.cos(a) * 0.5, math.sin(a) * 0.5, 1)), R.uniform(0.3, 0.6), 0.07)
gbm.to_mesh(glow.data)
gbm.free()


def bark_col(p):
    g = noise.noise(p.center * Vector((3, 3, 0.6))) * 0.5 + 0.5
    return lerp((0.10, 0.08, 0.12), (0.26, 0.22, 0.28), g)


paint(wood, bark_col)
assign({
    "eth_wood": mat_vc("eth_bark", (1, 1, 1), 0.9),
    "eth_crystals": mat_vc("eth_crystal", (1, 1, 1), 0.12, emit=0.6),
    "eth_glow": mat_glow("eth_glow", (0.66, 0.58, 1.0), 3.0),
})

if not globals().get("BUILD_ONLY"):
    export(["eth_wood", "eth_crystals", "eth_glow"], "eth_crystal.glb")
