"""Build a 3D garment from the front product photo, headless in Blender (bpy), and export a GLB.

The photo shows only the front. The garment's outline comes from the photo (background removed by a
flood fill from the border). The body is "inflated" from that outline: thickness grows with distance
from the edge, so it reads like a padded, laid-flat garment. The front is textured with the photo.
The back reuses the same photo, mirrored as seen from behind, because no photo of the back exists.

Usage: blendenv/bin/python garment3d.py <photo> <out.glb> <texture.jpg>
"""
import sys
from collections import deque

import bpy
import bmesh
import numpy as np
from PIL import Image, ImageFilter

photo, out_glb, tex_path = sys.argv[1], sys.argv[2], sys.argv[3]

src = Image.open(photo).convert("RGB")
W0, H0 = src.size
# Texture: the photo, capped at 1024 px tall, with the background turned pure white.
STEP = 9  # grid step in source pixels
gw, gh = W0 // STEP, H0 // STEP
small = np.asarray(src.resize((gw, gh), Image.BILINEAR)).astype(np.int16)

# Background = near-white pixels connected to the image border.
white = (small.min(axis=2) > 238) & ((small.max(axis=2) - small.min(axis=2)) < 12)
bg = np.zeros_like(white)
q = deque()
for x in range(gw):
    for y in (0, gh - 1):
        if white[y, x] and not bg[y, x]:
            bg[y, x] = True; q.append((y, x))
for y in range(gh):
    for x in (0, gw - 1):
        if white[y, x] and not bg[y, x]:
            bg[y, x] = True; q.append((y, x))
while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < gh and 0 <= nx < gw and white[ny, nx] and not bg[ny, nx]:
            bg[ny, nx] = True; q.append((ny, nx))
mask = ~bg

# Keep the largest connected garment region and fill small holes.
lab = np.zeros(mask.shape, np.int32); best, best_n, cur = 0, 0, 0
for y in range(gh):
    for x in range(gw):
        if mask[y, x] and not lab[y, x]:
            cur += 1; n = 0; q = deque([(y, x)]); lab[y, x] = cur
            while q:
                cy, cx = q.popleft(); n += 1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < gh and 0 <= nx < gw and mask[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur; q.append((ny, nx))
            if n > best_n: best, best_n = cur, n
mask = lab == best
# Trim one cell off the outline: the photo's soft edge pixels would show as a white rim.
er = mask.copy()
er[1:, :] &= mask[:-1, :]; er[:-1, :] &= mask[1:, :]; er[:, 1:] &= mask[:, :-1]; er[:, :-1] &= mask[:, 1:]
mask = er

# Distance to the edge (chamfer, two passes), in grid cells.
INF = 10 ** 6
d = np.where(mask, INF, 0).astype(np.float64)
for y in range(gh):
    for x in range(gw):
        if d[y, x]:
            for dy, dx, c in ((-1, 0, 1), (0, -1, 1), (-1, -1, 1.414), (-1, 1, 1.414)):
                ny, nx = y + dy, x + dx
                v = d[ny, nx] + c if 0 <= ny < gh and 0 <= nx < gw else c
                if v < d[y, x]: d[y, x] = v
for y in range(gh - 1, -1, -1):
    for x in range(gw - 1, -1, -1):
        if d[y, x]:
            for dy, dx, c in ((1, 0, 1), (0, 1, 1), (1, 1, 1.414), (1, -1, 1.414)):
                ny, nx = y + dy, x + dx
                v = d[ny, nx] + c if 0 <= ny < gh and 0 <= nx < gw else c
                if v < d[y, x]: d[y, x] = v

# Thickness profile: rounded near the edge, flattening toward the middle (like padding).
scale = 2.0 / gw                         # model is 2 units wide
dmax = d.max()
t = np.clip(d / min(dmax * 0.55, 7.0), 0, 1)
h = (np.sqrt(1 - (1 - t) ** 2)) * 0.26   # half-thickness in model units
h = np.array(Image.fromarray((h / 0.26 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))) / 255 * 0.26
h[~mask] = 0

# Folds: soft horizontal ripples (stronger on the sleeves and near the hem and cuffs), plus diagonal
# drag lines from the underarms, modulated by a smooth random field so no two folds look the same.
rng = np.random.default_rng(7)
def smooth_noise(sigma):
    n = (rng.random((gh, gw)) * 255).astype(np.uint8)
    n = np.array(Image.fromarray(n).filter(ImageFilter.GaussianBlur(sigma))).astype(np.float64)
    return (n - n.mean()) / (n.std() + 1e-6)
yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float64)
cols = np.nonzero(mask.any(axis=0))[0]; rows = np.nonzero(mask.any(axis=1))[0]
x0, x1 = cols.min(), cols.max(); y0, y1 = rows.min(), rows.max()
body_l = x0 + (x1 - x0) * 0.24; body_r = x0 + (x1 - x0) * 0.76
sleeve = np.clip(np.maximum(body_l - xx, xx - body_r) / ((x1 - x0) * 0.08), 0, 1)
low = np.clip((yy - (y0 + (y1 - y0) * 0.72)) / ((y1 - y0) * 0.28), 0, 1)
n1, n2 = smooth_noise(4), smooth_noise(9)
ripple = np.sin(yy / 2.3 + n1 * 1.6) * (0.35 + 0.65 * sleeve + 0.5 * low) * (0.6 + 0.4 * n2)
armpit_y = y0 + (y1 - y0) * 0.22
drag = np.zeros_like(yy)
for side in (-1, 1):
    ax = body_l if side < 0 else body_r
    dist = np.abs((xx - ax) * 0.8 * side - (yy - armpit_y))       # lines running down and inward
    reach = np.exp(-((xx - ax) ** 2 + (yy - armpit_y) ** 2) / (2 * ((x1 - x0) * 0.16) ** 2))
    drag += np.cos(dist / 1.6) * reach
folds = (ripple * 0.016 + drag * 0.020 + n2 * 0.008) * np.clip(t * 1.4, 0, 1)
h = np.where(mask, h + folds, 0)

# Vertices on grid corners; a corner belongs to the garment if any neighbouring cell does.
bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new("UVMap")
front, back, edge = {}, {}, {}
def corner_in(y, x):
    return any(0 <= y + dy < gh and 0 <= x + dx < gw and mask[y + dy, x + dx] for dy in (-1, 0) for dx in (-1, 0))
def corner_h(y, x):
    vals = [h[y + dy, x + dx] for dy in (-1, 0) for dx in (-1, 0) if 0 <= y + dy < gh and 0 <= x + dx < gw and mask[y + dy, x + dx]]
    full = len(vals) == 4
    return (min(vals) if not full else sum(vals) / 4), full
cx0, cy0 = gw / 2, gh / 2
def vert(y, x, side):
    hh, inside = corner_h(y, x)
    if not inside:                     # outline corner: shared by front and back
        if (y, x) not in edge:
            edge[(y, x)] = bm.verts.new(((x - cx0) * scale, 0.0, (cy0 - y) * scale))
        return edge[(y, x)]
    store = front if side > 0 else back
    if (y, x) not in store:
        store[(y, x)] = bm.verts.new(((x - cx0) * scale, -side * hh, (cy0 - y) * scale))  # front faces -Y (glTF +Z)
    return store[(y, x)]

for y in range(gh):
    for x in range(gw):
        if not mask[y, x]:
            continue
        quad = [(y, x), (y, x + 1), (y + 1, x + 1), (y + 1, x)]
        for side in (1, -1):
            vs = [vert(cy, cx, side) for cy, cx in quad]
            if len(set(vs)) < 3:
                continue
            order = list(reversed(range(4))) if side > 0 else list(range(4))
            seq = []
            for i in order:
                if vs[i] not in seq:
                    seq.append(vs[i])
            try:
                f = bm.faces.new(seq)
            except ValueError:
                continue
            for loop in f.loops:
                vx, _, vz = loop.vert.co
                u = vx / scale + cx0
                v = cy0 - vz / scale
                loop[uv_layer].uv = (u / gw, 1 - v / gh)

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh = bpy.data.meshes.new("garment")
bm.to_mesh(mesh)
bm.free()
obj = bpy.data.objects.new("Garment", mesh)
bpy.context.scene.collection.objects.link(obj)
for p in mesh.polygons:
    p.use_smooth = True

# Texture: photo with background set to white, saved as a compact JPEG.
tex = src.copy()
tex = tex.resize((int(W0 * 1024 / H0), 1024), Image.LANCZOS)
tex.save(tex_path, quality=82, optimize=True, progressive=True)
img = bpy.data.images.load(tex_path)
mat = bpy.data.materials.new("Fabric")
mat.use_nodes = True
nodes = mat.node_tree.nodes
bsdf = nodes.get("Principled BSDF")
texnode = nodes.new("ShaderNodeTexImage"); texnode.image = img
mat.node_tree.links.new(texnode.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.72
mat.use_backface_culling = False
mesh.materials.append(mat)

bpy.context.view_layer.objects.active = obj
obj.select_set(True)
# Smooth the inflated surface a little without changing the outline much.
mod = obj.modifiers.new("smooth", "CORRECTIVE_SMOOTH")
mod.iterations = 2
mod.use_pin_boundary = True
bpy.ops.object.modifier_apply(modifier=mod.name)
dec = obj.modifiers.new("dec", "DECIMATE"); dec.ratio = 0.45
bpy.ops.object.modifier_apply(modifier=dec.name)
for p in mesh.polygons:
    p.use_smooth = True

bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", use_selection=True,
                          export_image_format="JPEG", export_jpeg_quality=82,
                          export_apply=True, export_yup=True)
print("verts", len(mesh.vertices), "faces", len(mesh.polygons), "grid", gw, gh, "dmax", dmax)
