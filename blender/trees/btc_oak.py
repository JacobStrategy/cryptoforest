"""Bitcoin: the golden-veined ancient oak.

Run inside Blender 5.3 (Blender MCP `execute_blender_code`, or `blender -b -P btc_oak.py`).
Builds into scene "Trees", collection "btc_oak", and exports
~/Desktop/CryptoForest/export/btc_oak.glb with meshes btc_wood, btc_canopy, btc_leaves, btc_glow.
"""
import bisect
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

SEED = 21
OUT = os.path.join(os.path.expanduser("~"), "Desktop", "CryptoForest")
R = random.Random(SEED)

# ---------------------------------------------------------------- scene setup
sc = bpy.data.scenes.get("Trees") or bpy.data.scenes.new("Trees")
sc.unit_settings.system = 'METRIC'
if bpy.context.window:  # work in the Trees scene so hide_set and the depsgraph see our objects
    bpy.context.window.scene = sc
coll = bpy.data.collections.get("btc_oak")
if coll is None:
    coll = bpy.data.collections.new("btc_oak")
    sc.collection.children.link(coll)
for o in list(coll.objects):
    if not o.name.startswith("lookdev_"):
        bpy.data.objects.remove(o, do_unlink=True)
for blk in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs):
    for d in list(blk):
        if d.name.startswith("btc_"):  # only this script makes btc_* data
            blk.remove(d)


def link(ob):
    coll.objects.link(ob)
    return ob


# ---------------------------------------------------------------- materials
S = 128
img = bpy.data.images.get("leaf_sprite") or bpy.data.images.new("leaf_sprite", S, S, alpha=True)
px = [0.0] * (S * S * 4)
for j in range(S):
    for i in range(S):
        x = (i + 0.5) / S - 0.5
        y = (j + 0.5) / S
        half = 0.42 * math.sin(math.pi * min(1, y ** 0.85)) * (1 - 0.15 * y)
        inside = abs(x) < half and 0.04 < y < 0.98
        stem = abs(x) < 0.02 and y < 0.12
        vein = 1.0 - 0.25 * math.exp(-(x / 0.018) ** 2)
        edge = 0.85 + 0.15 * min(1, (half - abs(x)) / 0.08) if inside else 1
        k = (j * S + i) * 4
        px[k:k + 4] = [vein * edge] * 3 + [1.0 if (inside or stem) else 0.0]
img.pixels = px
img.pack()


def mat_vc(name, tint, rough=0.85, leaf=False):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Roughness"].default_value = rough
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs["Factor"].default_value = 1
    mix.inputs[6].default_value = (*tint, 1)
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    if leaf:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        mix2 = nt.nodes.new("ShaderNodeMix")
        mix2.data_type, mix2.blend_type = 'RGBA', 'MULTIPLY'
        mix2.inputs["Factor"].default_value = 1
        nt.links.new(mix.outputs[2], mix2.inputs[6])
        nt.links.new(tex.outputs["Color"], mix2.inputs[7])
        nt.links.new(mix2.outputs[2], bs.inputs["Base Color"])
        rnd = nt.nodes.new("ShaderNodeMath")
        rnd.operation = 'ROUND'  # glTF exporter reads this as alphaMode MASK
        nt.links.new(tex.outputs["Alpha"], rnd.inputs[0])
        nt.links.new(rnd.outputs[0], bs.inputs["Alpha"])
        m.surface_render_method = 'DITHERED'
        m.use_backface_culling = False
    else:
        nt.links.new(mix.outputs[2], bs.inputs["Base Color"])
    nt.links.new(bs.outputs[0], out.inputs[0])
    return m


def mat_glow(name, col, strength):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Base Color"].default_value = (*col, 1)
    bs.inputs["Emission Color"].default_value = (*col, 1)
    bs.inputs["Emission Strength"].default_value = strength
    nt.links.new(bs.outputs[0], out.inputs[0])
    return m


MATS = {
    "btc_wood": mat_vc("oak_bark", (0.42, 0.32, 0.23), 0.95),
    "btc_canopy": mat_vc("oak_canopy", (1, 1, 1), 0.9),
    "btc_leaves": mat_vc("oak_leaves", (1, 1, 1), 0.7, leaf=True),
    "btc_glow": mat_glow("oak_glow", (1.0, 0.70, 0.28), 2.5),
}


# ---------------------------------------------------------------- skeleton
def path(start, end, segs, sag=0.0, wob=0.12, seed=0):
    pts, d = [], end - start
    L = d.length
    for i in range(segs + 1):
        t = i / segs
        p = start + d * t
        p.z -= sag * math.sin(math.pi * t)
        n = noise.noise_vector(Vector((seed * 3.1 + t * 2.2, seed * 1.7, 0.5)))
        p += Vector((n.x, n.y, n.z * 0.4)) * wob * L * math.sin(math.pi * t)
        pts.append(p)
    return pts


def add_curve(name, branches, res=2, ures=4):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', 1.0, res, True
    for pts, radii in branches:
        sp = cu.splines.new('NURBS')
        sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (p.x, p.y, p.z, 1)
            sp.points[i].radius = radii(i / (len(pts) - 1))
        sp.order_u, sp.use_endpoint_u, sp.resolution_u = 3, True, ures
    return link(bpy.data.objects.new(name, cu))


def taper(r0, r1, k=0.8):
    return lambda t: r0 + (r1 - r0) * (t ** k)


def trunk_r(t):
    return 1.05 + 1.1 * max(0, 0.22 - t) ** 1.4 * 5 - 0.4 * t


B, tips, limbs = [], [], []
top = Vector((0.25, -0.1, 3.9))
trunk = path(Vector((0, 0, -0.6)), top, 10, wob=0.05, seed=1)
B.append((trunk, trunk_r))
for k in range(8):  # low buttress roots hugging the ground
    a = k / 8 * math.tau + R.uniform(-0.2, 0.2)
    s = Vector((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.9))
    L = R.uniform(1.9, 2.6)
    e = Vector((math.cos(a) * L, math.sin(a) * L, -0.35))
    B.append((path(s, e, 7, sag=0.15, wob=0.06, seed=10 + k), taper(0.85, 0.10, 0.55)))
for k in range(6):  # broad limbs reaching out, then up
    a = k / 6 * math.tau + R.uniform(-0.3, 0.3)
    s = top + Vector((0, 0, R.uniform(-1.0, 0.2)))
    reach = R.uniform(4.2, 5.6)
    e = Vector((math.cos(a) * reach, math.sin(a) * reach, R.uniform(6.4, 7.8)))
    pts = path(s, e, 10, sag=0.9, wob=0.12, seed=30 + k)
    B.append((pts, taper(0.62, 0.12)))
    limbs.append(pts)
    tips.append(e)
lead = path(top, top + Vector((0.3, 0.2, 4.6)), 8, wob=0.1, seed=50)
B.append((lead, taper(0.6, 0.12)))
limbs.append(lead)
tips.append(lead[-1])
for li, pts in enumerate(limbs):
    for j in range(3):
        i = R.randint(4, 8)
        s = pts[i]
        out = (pts[i] - pts[i - 1]).normalized()
        d = (out + Vector((R.uniform(-.9, .9), R.uniform(-.9, .9), R.uniform(0.3, 1.0)))).normalized()
        e = s + d * R.uniform(1.5, 2.6)
        B.append((path(s, e, 5, wob=0.15, seed=100 + li * 7 + j), taper(0.2, 0.04)))
        tips.append(e)
wood_c = add_curve("btc_trunk_curve", B, res=3, ures=5)

# gold veins spiralling up the trunk: the Bitcoin tree's signature
V = []
for k in range(6):
    a0 = k / 6 * math.tau + 0.3
    pts = []
    for i in range(30):
        t = i / 29
        z = 0.3 + t * 3.8
        tt = (z + 0.6) / 4.5
        r = trunk_r(tt) + 0.03
        a = a0 + t * 1.3 * (1 if k % 2 else -1) + noise.noise(Vector((k, t * 4, 0))) * 0.35
        c = trunk[min(10, int(tt * 10))]
        pts.append(Vector((c.x + math.cos(a) * r, c.y + math.sin(a) * r, z)))
    V.append((pts, lambda t: 0.013 * (1 - 0.6 * abs(t - 0.5) * 2) + 0.004))
veins_c = add_curve("btc_veins_curve", V, res=1, ures=3)


# the glowing B carved into the trunk, facing the hero camera (-Y here is +Z in glTF)
SIGN_Z = 1.75
td = bpy.data.curves.new("btc_sign_txt", 'FONT')
for fp in (r"C:\Windows\Fonts\georgiab.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"):
    if os.path.exists(fp):
        td.font = bpy.data.fonts.load(fp, check_existing=True)
        break
td.body, td.align_x, td.align_y = "B", 'CENTER', 'CENTER'
td.size, td.extrude, td.resolution_u = 1.45, 0.06, 3
sc_r = trunk_r((SIGN_Z + 0.6) / 4.5)
cz = trunk[min(10, round((SIGN_Z + 0.6) / 0.45))]
sign_o = link(bpy.data.objects.new("btc_sign_txt", td))
sign_o.location = (cz.x, cz.y - sc_r + 0.01, SIGN_Z)
sign_o.rotation_euler = (math.pi / 2, 0, 0)

# canopy volume
mb = bpy.data.metaballs.new("btc_canopy_mb")
mb.resolution, mb.threshold = 0.34, 0.6
for t in tips:
    for _ in range(4):
        el = mb.elements.new()
        el.co = t + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-0.3, 0.9)))
        el.radius = R.uniform(1.3, 1.9)
for _ in range(12):
    el = mb.elements.new()
    a, d = R.uniform(0, math.tau), R.uniform(0, 3.2)
    el.co = Vector((math.cos(a) * d, math.sin(a) * d, R.uniform(7.2, 8.8)))
    el.radius = R.uniform(1.4, 2.0)
mbo = link(bpy.data.objects.new("btc_canopy_mb", mb))

dg = sc.view_layers[0].depsgraph
dg.update()


def bake(name, src):
    old = bpy.data.meshes.get(name)
    if old is not None and old.users == 0:
        bpy.data.meshes.remove(old)  # keep mesh names clean across re-runs
    me = bpy.data.meshes.new_from_object(src.evaluated_get(dg))
    me.name = name
    ob = link(bpy.data.objects.new(name, me))
    src.hide_set(True, view_layer=sc.view_layers[0])
    src.hide_render = True
    for p in me.polygons:
        p.use_smooth = True
    return ob


def apply_decimate(ob, ratio):
    m = ob.modifiers.new("dec", 'DECIMATE')
    m.ratio = ratio
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier="dec")


def displace(ob, fn):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.normal_update()
    for v in bm.verts:
        v.co = v.co + v.normal * fn(v.co.copy())
    bm.to_mesh(ob.data)
    bm.free()


wood = bake("btc_wood", wood_c)
veins = bake("btc_glow", veins_c)
canopy = bake("btc_canopy", mbo)
displace(wood, lambda p: noise.noise(Vector((p.x * 3.5, p.y * 3.5, p.z * 0.35))) * 0.07 + noise.noise(p * 1.2) * 0.06)
displace(canopy, lambda p: noise.noise(p * 0.9) * 0.45 + noise.noise(p * 2.6) * 0.18)
apply_decimate(canopy, 0.3)
apply_decimate(wood, 0.55)
displace(canopy, lambda p: noise.noise(p * 4.0) * 0.12)
for p in canopy.data.polygons:
    p.use_smooth = False
canopy.data.calc_loop_triangles()

# seat the B on the bark: find the displaced surface in front of the trunk, then fuse it into btc_glow
hit, loc, _, _ = wood.ray_cast(Vector((cz.x, cz.y - 6, SIGN_Z)), Vector((0, 1, 0)))
shift = Vector((0, (loc.y if hit else cz.y - sc_r) - (cz.y - sc_r) - 0.03, 0))
sign_o.location += shift
dg.update()
em = bpy.data.meshes.new_from_object(sign_o.evaluated_get(dg))
em.transform(sign_o.matrix_world)
xs, ys, zs = ([v.co[i] for v in em.vertices] for i in range(3))
w, y0 = max(xs) - min(xs), min(ys)
bm = bmesh.new()
bm.from_mesh(veins.data)
bm.from_mesh(em)
for fx in (0.30, 0.56):  # the two strokes that turn the B into a bitcoin sign
    x = min(xs) + w * fx
    for z0, z1 in ((max(zs) - 0.03, max(zs) + 0.17), (min(zs) - 0.17, min(zs) + 0.03)):
        bmesh.ops.create_cube(bm, size=1, matrix=Matrix.LocRotScale(
            Vector((x, y0 + 0.05, (z0 + z1) / 2)), None, Vector((0.075, 0.1, z1 - z0))))
bm.to_mesh(veins.data)
bm.free()
bpy.data.meshes.remove(em)
sign_o.hide_set(True, view_layer=sc.view_layers[0])
sign_o.hide_render = True

# ---------------------------------------------------------------- leaf tufts
tris, vs = canopy.data.loop_triangles, canopy.data.vertices
acc, total = [], 0.0
for t in tris:
    total += t.area
    acc.append(total)
cards = bmesh.new()
uvl = cards.loops.layers.uv.new("UVMap")
for _ in range(2300):
    t = tris[bisect.bisect_left(acc, R.uniform(0, total))]
    a, b, c = (vs[k].co for k in t.vertices)
    u, w = R.random(), R.random()
    if u + w > 1:
        u, w = 1 - u, 1 - w
    base, nrm = a + (b - a) * u + (c - a) * w, t.normal.copy()
    for _ in range(5):
        p = base + nrm * R.uniform(-0.05, 0.25) + Vector((R.uniform(-.3, .3), R.uniform(-.3, .3), R.uniform(-.2, .2)))
        size = R.uniform(0.24, 0.36)
        z = (nrm + Vector((R.uniform(-.8, .8), R.uniform(-.8, .8), R.uniform(-.2, .8)))).normalized()
        x = z.cross(Vector((0, 0, 1)))
        if x.length < 1e-3:
            x = Vector((1, 0, 0))
        x.normalize()
        y = z.cross(x)
        rot = R.uniform(0, math.tau)
        xr = x * math.cos(rot) + y * math.sin(rot)
        yr = y * math.cos(rot) - x * math.sin(rot)
        q = [p - xr * size * .5, p + xr * size * .5, p + xr * size * .5 + yr * size, p - xr * size * .5 + yr * size]
        f = cards.faces.new([cards.verts.new(c2) for c2 in q])
        for lp, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
            lp[uvl].uv = uv
lme = bpy.data.meshes.new("btc_leaves")
cards.to_mesh(lme)
cards.free()
leaves = link(bpy.data.objects.new("btc_leaves", lme))

for n, m in MATS.items():
    ob = bpy.data.objects[n]
    ob.data.materials.clear()
    ob.data.materials.append(m)

# ---------------------------------------------------------------- vertex colours
DARK, MID, LIGHT, GOLD = (0.08, 0.17, 0.07), (0.33, 0.50, 0.14), (0.74, 0.80, 0.26), (0.98, 0.76, 0.28)
SUN = Vector((-0.4, -0.5, 0.75)).normalized()
CEN = Vector((0, 0, 6.4))


def lerp(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def paint(ob, fn):
    me = ob.data
    for attr in list(me.color_attributes):
        me.color_attributes.remove(attr)
    ca = me.color_attributes.new("Col", 'BYTE_COLOR', 'CORNER')
    for poly in me.polygons:
        c = fn(poly)
        for li in poly.loop_indices:
            ca.data[li].color = (*c, 1)


def canopy_col(p):
    sun = max(0, (p.center - CEN).normalized().dot(SUN))
    return lerp(DARK, MID, min(1, 0.15 + sun * 0.7))


def leaf_col(p):
    sun = max(0, (p.center - CEN).normalized().dot(SUN))
    g = noise.noise(p.center * 0.45) * 0.5 + 0.5
    c = lerp(DARK, MID, min(1, 0.3 + sun * 0.9))
    c = lerp(c, LIGHT, max(0, sun - 0.45) * 1.5)
    if R.random() < 0.06 + 0.3 * g * sun:
        c = lerp(c, GOLD, R.uniform(0.5, 0.95))
    j = R.uniform(0.9, 1.08)
    return [min(1, x * j) for x in c]


def bark_col(p):
    g = noise.noise(p.center * Vector((2.5, 2.5, 0.5))) * 0.5 + 0.5
    c = [0.5 + 0.4 * g] * 3
    moss = (0.5 if p.normal.z > 0.35 else 0) + (0.55 if p.center.z < 0.7 else 0) * (noise.noise(p.center * 1.3) * 0.5 + 0.5)
    return lerp(c, (0.30, 0.42, 0.16), min(1, moss))


paint(canopy, canopy_col)
paint(leaves, leaf_col)
paint(wood, bark_col)

# ---------------------------------------------------------------- export
os.makedirs(os.path.join(OUT, "export"), exist_ok=True)
names = ["btc_wood", "btc_canopy", "btc_leaves", "btc_glow"]
for s2 in bpy.data.scenes:  # the exporter also picks up selected objects in other scenes
    for vl in s2.view_layers:
        for o in vl.objects:
            o.select_set(False, view_layer=vl)
for n in names:
    bpy.data.objects[n].select_set(True)
with bpy.context.temp_override(scene=sc, view_layer=sc.view_layers[0]):
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, "export", "btc_oak.glb"), export_format='GLB', use_selection=True, use_active_scene=True,
        export_apply=True, export_yup=True, export_cameras=False, export_lights=False,
        export_vertex_color='ACTIVE', export_normals=True, export_tangents=False)
