# Blender sources

Each tree is built by a Python script run inside Blender (through the Blender MCP or `blender -b -P`).
Scripts are seeded, so re-running one gives the same tree.

Pipeline per species:

1. Branch skeleton as tapered NURBS curves (trunk, buttress roots, limbs, twigs), converted to mesh and given bark ridges.
2. Canopy volume from metaballs, displaced with layered noise and decimated.
3. Leaf cards in tufts over the canopy surface, using a generated alpha leaf sprite (alpha MASK in glTF).
4. Vertex colours for light, moss and gold leaves (`Col`), so the web scene can tint and wither foliage per coin.
5. Export as GLB with four named meshes: `*_wood`, `*_canopy`, `*_leaves`, `*_glow`.

Exports are then optimized with gltf-transform and copied to `public/models/`.
