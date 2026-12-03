"""Shared helpers for the CryptoForest tree scripts (Blender 5.3).

Each species script execs this file first:
    exec(open(os.path.join(os.path.dirname(__file__), "_common.py")).read())
then calls setup("<collection>"), builds meshes and calls export(...).
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

OUT = os.path.join(os.path.expanduser("~"), "Desktop", "CryptoForest")
sc = coll = dg = None


def setup(name, prefix=None):
    """Work in scene "Trees", in a fresh collection `name` (lookdev_* objects survive)."""
    global sc, coll
    sc = bpy.data.scenes.get("Trees") or bpy.data.scenes.new("Trees")
    sc.unit_settings.system = 'METRIC'
    if bpy.context.window:
        bpy.context.window.scene = sc
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        sc.collection.children.link(coll)
    lc = sc.view_layers[0].layer_collection.children.get(name)
    if lc is not None:
        lc.exclude = False  # a look-dev pass may have excluded it
    prefix = (prefix or name.split("_")[0]) + "_"
    for o in list(coll.objects):
        if not o.name.startswith("lookdev_"):
            bpy.data.objects.remove(o, do_unlink=True)
    for blk in (bpy.data.meshes, bpy.data.curves, bpy.data.metaballs):
        for d in list(blk):
            if d.name.startswith(prefix):
                blk.remove(d)
    return sc, coll


def link(ob):
    coll.objects.link(ob)
    return ob


def mat_vc(name, tint, rough=0.85, emit=0.0, metal=0.0, alpha_img=None):
    """Principled material driven by the "Col" vertex colours times `tint`."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs["Factor"].default_value = 1
    mix.inputs[6].default_value = (*tint, 1)
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    col = mix.outputs[2]
    if alpha_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = alpha_img
        mix2 = nt.nodes.new("ShaderNodeMix")
        mix2.data_type, mix2.blend_type = 'RGBA', 'MULTIPLY'
        mix2.inputs["Factor"].default_value = 1
        nt.links.new(col, mix2.inputs[6])
        nt.links.new(tex.outputs["Color"], mix2.inputs[7])
        col = mix2.outputs[2]
        rnd = nt.nodes.new("ShaderNodeMath")
        rnd.operation = 'ROUND'  # glTF exporter reads this as alphaMode MASK
        nt.links.new(tex.outputs["Alpha"], rnd.inputs[0])
        nt.links.new(rnd.outputs[0], bs.inputs["Alpha"])
        m.surface_render_method = 'DITHERED'
        m.use_backface_culling = False
    nt.links.new(col, bs.inputs["Base Color"])
    if emit:
        nt.links.new(col, bs.inputs["Emission Color"])
        bs.inputs["Emission Strength"].default_value = emit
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


def bake(name, src, smooth=True):
    """Evaluate a curve/metaball/text object into a mesh object `name` and hide the source."""
    d = sc.view_layers[0].depsgraph
    d.update()
    me = bpy.data.meshes.new_from_object(src.evaluated_get(d))
    me.transform(src.matrix_world)
    me.name = name
    ob = link(bpy.data.objects.new(name, me))
    src.hide_set(True, view_layer=sc.view_layers[0])
    src.hide_render = True
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def mesh_from_bm(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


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


def lerp(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def paint(ob, fn):
    """Per-face vertex colours in a "Col" attribute; fn(polygon) -> rgb."""
    me = ob.data
    for attr in list(me.color_attributes):
        me.color_attributes.remove(attr)
    ca = me.color_attributes.new("Col", 'BYTE_COLOR', 'CORNER')
    for poly in me.polygons:
        c = fn(poly)
        for li in poly.loop_indices:
            ca.data[li].color = (*c, 1)


def assign(mats):
    for n, m in mats.items():
        ob = bpy.data.objects[n]
        ob.data.materials.clear()
        ob.data.materials.append(m)


def export(names, filename):
    """Export only `names` from the Trees scene to Desktop/CryptoForest/export/<filename>."""
    os.makedirs(os.path.join(OUT, "export"), exist_ok=True)
    for s2 in bpy.data.scenes:  # the exporter also sees selections in other scenes
        for vl in s2.view_layers:
            for o in vl.objects:
                o.select_set(False, view_layer=vl)
    for n in names:
        bpy.data.objects[n].select_set(True, view_layer=sc.view_layers[0])
    fp = os.path.join(OUT, "export", filename)
    with bpy.context.temp_override(scene=sc, view_layer=sc.view_layers[0]):
        bpy.ops.export_scene.gltf(
            filepath=fp, export_format='GLB', use_selection=True, use_active_scene=True,
            export_apply=True, export_yup=True, export_cameras=False, export_lights=False,
            export_vertex_color='ACTIVE', export_normals=True, export_tangents=False)
    return fp
