"""Solana: a bright bamboo grove. Fast, tall, segmented culms with leaf sprays near the top.

Run in Blender 5.3 via exec with __file__ set (see blender/README.md).
Exports Desktop/CryptoForest/export/sol_bamboo.glb with sol_culms, sol_leaves, sol_glow.
BUILD_ONLY=True in the exec globals skips the export.
"""
import os

exec(open(os.path.join(os.path.dirname(__file__), "_common.py"), encoding="utf-8").read())

R = random.Random(2020)
setup("sol_bamboo")

SIDES = 8
culm_bm, leaf_bm, glow_bm = bmesh.new(), bmesh.new(), bmesh.new()
culm_col, leaf_col = [], []
BASE, TOP = (0.30, 0.46, 0.08), (0.78, 0.93, 0.24)
LEAF_D, LEAF_L = (0.30, 0.52, 0.10), (0.72, 0.90, 0.28)


def frame(axis):
    x = axis.cross(Vector((0, 1, 0)))
    if x.length < 1e-3:
        x = Vector((1, 0, 0))
    x.normalize()
    return x, axis.cross(x).normalized()


def ring(bm, c, axis, r):
    x, y = frame(axis)
    return [bm.verts.new(c + (x * math.cos(a) + y * math.sin(a)) * r)
            for a in (i / SIDES * math.tau for i in range(SIDES))]


def bridge(bm, a, b):
    fs = []
    for i in range(SIDES):
        j = (i + 1) % SIDES
        fs.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    return fs


def leaf(bm, base, d, L, w):
    """A drooping lance leaf: base, two shoulders, a bent tip, folded along the midrib."""
    d = d.normalized()
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 1e-3:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(d).normalized()
    mid = base + d * L * 0.45 - Vector((0, 0, L * 0.08))
    tip = base + d * L - Vector((0, 0, L * 0.35))
    vs = [bm.verts.new(base), bm.verts.new(mid + side * w + up * w * 0.3),
          bm.verts.new(tip), bm.verts.new(mid - side * w + up * w * 0.3), bm.verts.new(mid - up * w * 0.15)]
    return [bm.faces.new((vs[0], vs[1], vs[4])), bm.faces.new((vs[1], vs[2], vs[4])),
            bm.faces.new((vs[2], vs[3], vs[4])), bm.faces.new((vs[3], vs[0], vs[4]))]


for k in range(30):
    a, d = R.uniform(0, math.tau), math.sqrt(R.random()) * 0.95
    root = Vector((math.cos(a) * d, math.sin(a) * d, -0.2))
    H = R.uniform(4.6, 7.2) * (1 - 0.25 * d / 0.95)
    lean = Vector((math.cos(a) * 0.12 * d + R.uniform(-.05, .05), math.sin(a) * 0.12 * d + R.uniform(-.05, .05), 1))
    r0 = R.uniform(0.05, 0.08)
    nodes = max(6, int(H / R.uniform(0.48, 0.6)))
    jitter = R.uniform(0.85, 1.1)

    def at(t):
        # the culm bows outward a little as it rises
        return root + Vector((lean.x * H * t * t * 0.6, lean.y * H * t * t * 0.6, H * t))

    prev = None
    for n in range(nodes + 1):
        t = n / nodes
        c = at(t)
        axis = (at(min(1, t + 0.01)) - at(max(0, t - 0.01))).normalized()
        r = r0 * (1 - 0.45 * t)
        tint = [min(1, v * jitter) for v in lerp(BASE, TOP, t ** 0.8)]
        lo = ring(culm_bm, c - axis * 0.03, axis, r)
        hi = ring(culm_bm, c + axis * 0.03, axis, r * 1.0)
        if prev is not None:
            for f in bridge(culm_bm, prev, lo):
                culm_col.append(tint)
        for f in bridge(culm_bm, lo, hi):
            culm_col.append(tint)
        prev = hi
        if 0 < n < nodes:  # glowing node band
            g0 = ring(glow_bm, c - axis * 0.012, axis, r * 1.06)
            g1 = ring(glow_bm, c + axis * 0.012, axis, r * 1.06)
            bridge(glow_bm, g0, g1)
        if t > 0.35 and R.random() < 0.95:  # leaf spray at this node
            for _ in range(R.randint(6, 10)):
                ang = R.uniform(0, math.tau)
                dirn = Vector((math.cos(ang), math.sin(ang), R.uniform(-0.15, 0.35)))
                fs = leaf(leaf_bm, c + dirn.normalized() * r, dirn, R.uniform(0.6, 1.0) * (1.1 - 0.3 * t),
                          R.uniform(0.06, 0.09))
                lc = lerp(LEAF_D, LEAF_L, min(1, R.uniform(0.2, 0.9) + 0.3 * (t - 0.35)))
                leaf_col.extend([lc] * len(fs))
    tip = culm_bm.verts.new(at(1) + (at(1) - at(0.98)).normalized() * 0.08)
    for i in range(SIDES):
        culm_bm.faces.new((prev[i], prev[(i + 1) % SIDES], tip))
        culm_col.append(TOP)

culms = mesh_from_bm("sol_culms", culm_bm)
leaves = mesh_from_bm("sol_leaves", leaf_bm)
glow = mesh_from_bm("sol_glow", glow_bm)
for o in (culms,):
    for p in o.data.polygons:
        p.use_smooth = True
paint(culms, lambda p: culm_col[p.index])
paint(leaves, lambda p: leaf_col[p.index])
assign({
    "sol_culms": mat_vc("sol_culm", (1, 1, 1), 0.45, emit=0.25),
    "sol_leaves": mat_vc("sol_leaf", (1, 1, 1), 0.6, emit=0.15),
    "sol_glow": mat_glow("sol_glow", (0.86, 1.0, 0.45), 1.6),
})
leaves.data.materials[0].use_backface_culling = False

if not globals().get("BUILD_ONLY"):
    export(["sol_culms", "sol_leaves", "sol_glow"], "sol_bamboo.glb")
