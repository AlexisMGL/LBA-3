"""Author the elderly mechanic on the complete native Baldino/Grobo skeleton.

Coordinates below are engine Y-up metres, in the first native idle pose.
The authoring process is isolated and never touches an interactive Blender scene.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

COLORS = {
    'skin': (221, 151, 78), 'skin_light': (231, 166, 94),
    'skin_shadow': (166, 102, 49), 'ear_inner': (191, 121, 65),
    'hair': (225, 221, 208), 'hair_shadow': (198, 197, 185),
    'eye': (243, 236, 216), 'pupil': (34, 30, 25),
    'shirt': (103, 49, 51), 'shirt_light': (125, 62, 62),
    'shirt_dark': (77, 36, 40), 'apron': (198, 176, 131),
    'apron_edge': (170, 146, 105), 'stitch': (222, 202, 157),
    'stain': (178, 153, 109), 'pants': (63, 82, 68),
    'pants_edge': (52, 68, 57), 'leather': (107, 59, 35),
    'sole': (70, 43, 29), 'steel': (138, 145, 144),
    'steel_edge': (99, 110, 111), 'handle': (172, 91, 24),
}

def linear(x):
    x /= 255
    return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4

MATERIALS = {}
for name, rgb in COLORS.items():
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material['srgb'] = rgb
    rgba = tuple(linear(v) for v in rgb) + (1,)
    material.diffuse_color = rgba
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = .8 if 'steel' in name else 1
    MATERIALS[name] = material

def point(v):
    return (v[0], -v[2], v[1])

def weights(bone, second=None, amount=0):
    return [(bone, 1 - amount), (second, amount)] if second is not None and amount > 0 else [(bone, 1)]

def make(name, vertices, faces, color, binding, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([point(v) for v in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(MATERIALS[color])
    groups = {}
    for i, v in enumerate(vertices):
        values = binding(i, v) if callable(binding) else binding
        for bone, value in values:
            if value <= 0:
                continue
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name='native_' + str(bone))
            groups[bone].add([i], value, 'REPLACE')
    for face in mesh.polygons:
        face.use_smooth = smooth
    return obj

def ellipsoid(name, center, radius, color, bone, segments=24, rings=14):
    vertices, faces = [(center[0], center[1] + radius[1], center[2])], []
    for j in range(1, rings):
        phi = math.pi * j / rings
        for i in range(segments):
            theta = 2 * math.pi * i / segments
            vertices.append((center[0] + radius[0] * math.sin(phi) * math.cos(theta),
                             center[1] + radius[1] * math.cos(phi),
                             center[2] + radius[2] * math.sin(phi) * math.sin(theta)))
    for i in range(segments):
        faces.append((0, 1 + (i + 1) % segments, 1 + i))
    for j in range(rings - 2):
        for i in range(segments):
            a = 1 + j * segments + i
            b = 1 + j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    bottom = len(vertices)
    vertices.append((center[0], center[1] - radius[1], center[2]))
    for i in range(segments):
        faces.append((bottom, 1 + (rings - 2) * segments + i,
                      1 + (rings - 2) * segments + (i + 1) % segments))
    return make(name, vertices, faces, color, weights(bone))

def tube(name, stations, color, bindings, sides=16, caps=True):
    """A joined elliptical sweep with gradual cross sections, never separate joint balls."""
    vertices, faces, vertex_weights = [], [], []
    for j, station in enumerate(stations):
        center, rx, rz = Vector(station[0]), station[1], station[2]
        direction = Vector(stations[min(j + 1, len(stations) - 1)][0]) - Vector(stations[max(j - 1, 0)][0])
        direction.normalize()
        u = Vector((1, 0, 0))
        if abs(direction.dot(u)) > .92:
            u = Vector((0, 0, 1))
        u = (u - direction * direction.dot(u)).normalized()
        v = direction.cross(u).normalized()
        for i in range(sides):
            a = 2 * math.pi * i / sides
            vertices.append(tuple(center + u * (math.cos(a) * rx) + v * (math.sin(a) * rz)))
            vertex_weights.append(bindings[j])
    for j in range(len(stations) - 1):
        for i in range(sides):
            a = j * sides + i
            b = j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    if caps:
        faces.append(tuple(reversed(range(sides))))
        faces.append(tuple((len(stations) - 1) * sides + i for i in range(sides)))
    return make(name, vertices, faces, color, lambda i, _: vertex_weights[i])

def stroke(name, points, radius, color, binding):
    return tube(name, [(p, radius, radius) for p in points], color, [binding] * len(points), 7)

def loft(name, sections, color, binding, segments=28, roundness=1):
    # Sections: y, half-width, front depth, back depth, z centre.
    vertices, faces = [], []
    for y, rx, front, back, z in sections:
        for i in range(segments):
            a = i * 2 * math.pi / segments
            c, s = math.cos(a), math.sin(a)
            c = math.copysign(abs(c) ** roundness, c)
            s = math.copysign(abs(s) ** roundness, s)
            vertices.append((rx * s, y, z + c * (front if c >= 0 else back)))
    for j in range(len(sections) - 1):
        for i in range(segments):
            a = j * segments + i
            b = j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    faces += [tuple(reversed(range(segments))), tuple((len(sections) - 1) * segments + i for i in range(segments))]
    return make(name, vertices, faces, color, binding)

# A shaped, continuous head: narrow lower jaw, full cheeks, rounded forehead and bald crown.
head_sections = [(.88, .075, .080, .08, .03), (.94, .12, .125, .12, .035),
                 (1.00, .175, .175, .16, .035), (1.10, .215, .215, .185, .025),
                 (1.20, .225, .230, .195, .015), (1.32, .216, .219, .190, .0),
                 (1.42, .183, .181, .160, -.015), (1.49, .118, .119, .11, -.02),
                 (1.515, .040, .043, .04, -.025), (1.52, .008, .01, .01, -.025)]
loft('Head_shaped_jaw_cheeks_bald_crown', head_sections, 'skin', weights(4), 40)

def head_front(x, y):
    for lo, hi in zip(head_sections, head_sections[1:]):
        if lo[0] <= y <= hi[0]:
            t = (y - lo[0]) / (hi[0] - lo[0])
            rx, depth, z = [lo[i] * (1 - t) + hi[i] * t for i in [1, 2, 4]]
            return z + depth * math.sqrt(max(0, 1 - (x / rx) ** 2))
    raise ValueError('Outside head surface')

# Real eye volumes, restrained pupils and thick swept eyebrows.
for sign, label in [(-1, 'L'), (1, 'R')]:
    x = sign * .105
    ellipsoid('Eye_white_' + label, (x, 1.285, .223), (.050, .070, .029), 'eye', 4, 28, 16)
    ellipsoid('Pupil_' + label, (x - sign * .007, 1.282, .250), (.017, .029, .010), 'pupil', 4, 24, 14)
    ellipsoid('Eye_glint_' + label, (x - sign * .011, 1.297, .260), (.005, .008, .003), 'eye', 4, 12, 8)
    tube('Thick_white_brow_' + label,
         [((sign * .190, 1.363, head_front(.190, 1.363) + .004), .004, .005),
          ((sign * .160, 1.382, head_front(.160, 1.382) + .010), .020, .017),
          ((sign * .115, 1.365, head_front(.115, 1.365) + .012), .024, .021),
          ((sign * .058, 1.331, head_front(.058, 1.331) + .010), .013, .014)],
         'hair', [weights(4)] * 4, 10)
    stroke('Lower_eye_crease_' + label,
           [(sign * .145, 1.222, .204), (sign * .168, 1.235, .181),
            (sign * .175, 1.253, .160)], .0022, 'skin_shadow', weights(4))

# Small mouth corners are tucked beside the trunk root, without a dark cut across the face.
for sign in [-1, 1]:
    stroke('Mouth_corner_' + str(sign), [(sign * .075, 1.015, .206),
           (sign * .104, 1.013, .192), (sign * .125, 1.025, .170)],
           .003, 'skin_shadow', weights(4))

# Full original trunk chain (head -> 14 -> 15 -> 16), with blended rings through each joint.
trunk_sections = [((0, 1.155, .224), .073, .055), ((0, 1.107, .297), .095, .078),
                  ((0, 1.045, .390), .090, .080), ((0, .972, .470), .079, .072),
                  ((0, .879, .530), .068, .061), ((0, .780, .566), .060, .056),
                  ((0, .687, .577), .053, .050), ((0, .601, .585), .048, .045),
                  ((0, .555, .602), .043, .038)]
trunk_weights = [weights(4), weights(4, 14, .45), weights(14), weights(14, 15, .25),
                 weights(14, 15, .65), weights(15), weights(15, 16, .55), weights(16), weights(16)]
smooth_sections, smooth_weights = [], []
for j in range(len(trunk_sections) - 1):
    a, b = trunk_sections[j], trunk_sections[j + 1]
    wa, wb = dict(trunk_weights[j]), dict(trunk_weights[j + 1])
    for step in range(3):
        t = step / 3
        smooth_sections.append((tuple(a[0][k] * (1 - t) + b[0][k] * t for k in range(3)),
                                a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t))
        smooth_weights.append([(bone, wa.get(bone, 0) * (1 - t) + wb.get(bone, 0) * t)
                               for bone in set(wa) | set(wb)])
smooth_sections.append(trunk_sections[-1])
smooth_weights.append(trunk_weights[-1])
tube('Trunk_continuous_three_joint_skin', smooth_sections, 'skin', smooth_weights, 24, False)
# The dark opening is recessed inside a warm rim, rather than a flat black end.
tube('Trunk_tip_rim', [((0, .564, .598), .043, .039), ((0, .550, .606), .044, .040),
                      ((0, .549, .605), .030, .026)], 'skin_light', [weights(16)] * 3, 20, False)
ellipsoid('Trunk_recessed_nostril', (0, .555, .605), (.029, .010, .024), 'skin_shadow', 16, 20, 8)

# Layered ear leaves have a fold and thickness; their tips retain the native secondary bones.
for sign, root, tip, label in [(-1, 18, 19, 'L'), (1, 17, 20, 'R')]:
    outline = [(.198, 1.290, .018), (.288, 1.330, .018), (.425, 1.400, -.002),
               (.440, 1.345, -.005), (.420, 1.218, .015), (.362, 1.103, .025),
               (.277, 1.110, .036), (.204, 1.185, .040)]
    vertices = [(sign * x, y, z) for x, y, z in outline]
    vertices += [(sign * .305, 1.238, .105)]
    vertices += [(sign * x, y, z - .045) for x, y, z in outline]
    vertices += [(sign * .302, 1.236, -.050)]
    faces = []
    for i in range(8):
        j = (i + 1) % 8
        faces.extend([(8, i, j), (17, j + 9, i + 9), (i, i + 9, j + 9, j)])
    if sign > 0:
        faces = [tuple(reversed(face)) for face in faces]
    make('Ear_folded_leaf_' + label, vertices, faces, 'skin',
         lambda i, v, r=root, t=tip: weights(r, t, max(0, min(.95, (abs(v[0]) - .23) / .20))))
    inner = [(sign * x, y, z) for x, y, z in [(.240, 1.267, .063), (.377, 1.344, .040),
             (.373, 1.225, .065), (.326, 1.151, .066), (.282, 1.188, .082)]]
    inner_faces = [(0, 1, 2), (0, 2, 4), (2, 3, 4)]
    if sign > 0:
        inner_faces = [tuple(reversed(face)) for face in inner_faces]
    make('Ear_inner_fold_' + label, inner, inner_faces, 'ear_inner',
         lambda i, v, r=root, t=tip: weights(r, t, max(0, min(.8, (abs(v[0]) - .23) / .20))))

# White hair is modelled as overlapping tapered locks; no hat or red tuft is generated.
for sign, label in [(-1, 'L'), (1, 'R')]:
    for n, (y, z, endx, endy) in enumerate([(1.468, -.065, .320, 1.385),
                                           (1.430, -.125, .318, 1.320),
                                           (1.380, -.165, .292, 1.267)]):
        tube('White_hair_lock_' + label + str(n),
             [((sign * .175, y, z), .035, .037),
              ((sign * .240, y - .015, z - .012), .050, .043),
              ((sign * (endx - .020), endy + .023, z - .025), .027, .026),
              ((sign * endx, endy, z - .025), .002, .002)],
             'hair' if n != 1 else 'hair_shadow', [weights(4)] * 4, 10)
for x in [-.11, 0, .11]:
    tube('White_back_lock_' + str(x), [((x, 1.444, -.14), .044, .034),
          ((x, 1.395, -.208), .052, .035), ((x, 1.31, -.23), .004, .004)],
          'hair_shadow', [weights(4)] * 3, 10)

# The shirt is a tailored continuous torso, with a small standing collar.
body_sections = [(.38, .235, .164, .145, .015), (.43, .272, .205, .158, .02),
                 (.55, .311, .235, .173, .02), (.68, .318, .222, .17, .02),
                 (.80, .304, .185, .155, .022), (.866, .258, .148, .13, .02),
                 (.925, .158, .108, .095, .025), (.97, .095, .080, .077, .025)]
def torso_binding(_, v):
    return weights(2, 3, max(0, min(1, (v[1] - .35) / .30)))
loft('Shirt_shaped_torso', body_sections, 'shirt', torso_binding, 32)
loft('Shirt_standing_collar', [(.925, .108, .090, .085, .025),
     (.959, .111, .092, .087, .025), (.973, .101, .084, .080, .025)], 'shirt_dark', weights(3), 24)

for sign, upper, lower, label in [(1, 9, 10, 'R'), (-1, 11, 12, 'L')]:
    centers = [(sign * .245, .840, .025), (sign * .292, .772, .045),
               (sign * .360, .620, .092), (sign * .400, .500, .133),
               (sign * .414, .439, .151)]
    sleeve = [(p, r, r * .90) for p, r in zip(centers, [.095, .108, .100, .090, .082])]
    tube('Sleeve_joined_' + label, sleeve, 'shirt', [weights(3, upper, .5), weights(upper),
         weights(upper), weights(upper, lower, .35), weights(upper, lower, .82)], 20)
    tube('Rolled_cuff_' + label, [((sign * .406, .464, .143), .087, .079),
         ((sign * .420, .431, .155), .094, .085), ((sign * .424, .412, .159), .082, .074)],
         'shirt_light', [weights(upper, lower, .6), weights(lower), weights(lower)], 20)
    tube('Forearm_' + label, [((sign * .421, .416, .156), .067, .062),
         ((sign * .439, .322, .170), .060, .056), ((sign * .446, .284, .178), .057, .052)],
         'skin', [weights(lower)] * 3, 20)
    ellipsoid('Hand_mitten_' + label, (sign * .447, .242, .179), (.071, .085, .063), 'skin', lower, 24, 14)
    ellipsoid('Hand_thumb_' + label, (sign * .405, .265, .216), (.032, .047, .031), 'skin_light', lower, 18, 10)
    for j in [-1, 0, 1]:
        x = sign * .447 + j * .024
        stroke('Finger_crease_' + label + str(j), [(x, .216, .233), (x, .233, .240)],
               .0014, 'skin_shadow', weights(lower))

# Cloth trousers and real boots, with complete original leg chains.
loft('Trouser_hips', [(.48, .23, .15, .14, .01), (.39, .275, .173, .158, .01),
     (.33, .27, .16, .145, .01)], 'pants', weights(2), 28)
for sign, thigh, shin, label in [(1, 5, 6, 'R'), (-1, 7, 8, 'L')]:
    tube('Trouser_leg_' + label, [((sign * .16, .41, .008), .127, .140),
         ((sign * .185, .33, .005), .129, .137), ((sign * .216, .235, .014), .110, .118),
         ((sign * .233, .167, .017), .086, .095)], 'pants',
         [weights(2, thigh, .55), weights(thigh), weights(thigh, shin, .3), weights(shin)], 24)
    tube('Trouser_cuff_' + label, [((sign * .231, .185, .017), .089, .097),
         ((sign * .235, .160, .02), .087, .094)], 'pants_edge', [weights(shin)] * 2, 20)
    boot = loft('Boot_upper_' + label, [(.033, .108, .182, .100, .085),
        (.055, .117, .190, .110, .085), (.095, .113, .181, .103, .078),
        (.133, .096, .146, .094, .055), (.165, .074, .088, .078, .030)],
        'leather', weights(shin), 28, .67)
    sole = loft('Boot_sole_' + label, [(.008, .112, .185, .107, .085),
        (.016, .120, .195, .112, .085), (.035, .120, .195, .112, .085),
        (.039, .113, .187, .105, .085)], 'sole', weights(shin), 28, .67)
    for obj in [boot, sole]:
        for vertex in obj.data.vertices:
            vertex.co.x += sign * .236
    stroke('Boot_seam_' + label, [(sign * .236 - .083, .085, .18),
           (sign * .236, .100, .240), (sign * .236 + .083, .085, .18)],
           .002, 'sole', weights(shin))

def body_front(x, y):
    if y <= body_sections[0][0]:
        rx, depth, z = .31, .21, .015
    else:
        a, b = body_sections[-2], body_sections[-1]
        for lo, hi in zip(body_sections, body_sections[1:]):
            if lo[0] <= y <= hi[0]:
                a, b = lo, hi
                break
        t = max(0, min(1, (y - a[0]) / (b[0] - a[0])))
        rx, depth, z = [a[i] * (1 - t) + b[i] * t for i in [1, 2, 4]]
    return z + depth * math.sqrt(max(.03, 1 - (x / rx) ** 2))

def apron_front(x, y):
    # A loose skirt clears both the hips and the shirt, including between mesh rings.
    skirt = .025 + .260 * math.sqrt(max(.03, 1 - (x / .335) ** 2))
    shirt = body_front(x, y) + .030
    if y <= .57:
        return max(skirt, shirt)
    t = min(1, (y - .57) / .12)
    return max(skirt * (1 - t) + shirt * t, shirt)

# An apron with curved armholes and a free hanging hem, not a rectangle painted on the belly.
apron_levels = [(.305, .274), (.325, .292), (.39, .302), (.48, .306), (.57, .294),
                (.64, .254), (.69, .208), (.75, .180), (.82, .173), (.856, .164)]
vertices, faces = [], []
columns = 28
for y, halfwidth in apron_levels:
    for i in range(columns + 1):
        x = halfwidth * (2 * i / columns - 1)
        vertices.append((x, y, apron_front(x, y)))
for j in range(len(apron_levels) - 1):
    for i in range(columns):
        a = j * (columns + 1) + i
        faces.append((a, a + 1, a + columns + 2, a + columns + 1))
make('Apron_shaped_bib_and_hanging_skirt', vertices, faces, 'apron', weights(3))
for sign in [-1, 1]:
    path = [(sign * width, y, apron_front(sign * width, y) + .001) for y, width in apron_levels]
    stroke('Apron_bound_side_' + str(sign), path, .0022, 'apron_edge', weights(3))
    # Straps have a flattened section following the shoulder.
    tube('Apron_shoulder_strap_' + str(sign),
         [((sign * .153, .828, apron_front(sign * .153, .828) + .004), .021, .003),
          ((sign * .191, .902, .111), .021, .003), ((sign * .218, .919, .010), .021, .003),
          ((sign * .204, .875, -.111), .021, .003), ((sign * .174, .73, -.15), .020, .003)],
         'apron', [weights(3)] * 5, 10)
stroke('Apron_hem_stitch', [(x, .320, apron_front(x, .320) + .003) for x in [-.265 + i * .0106 for i in range(51)]],
       .0016, 'stitch', weights(3))
stroke('Apron_waist_tie', [(-.29, .55, -.05), (-.235, .55, -.139), (0, .55, -.172),
       (.235, .55, -.139), (.29, .55, -.05)], .007, 'apron_edge', weights(3))

# A pouch with a bowed surface, thick upper lip and individual stitches.
pocket_rows = [(.384, .072, .234, .010), (.405, .060, .246, .023),
               (.49, .061, .248, .035), (.554, .066, .243, .024)]
vertices, faces = [], []
for y, left, right, bulge in pocket_rows:
    for i in range(13):
        t = i / 12
        x = left + (right - left) * t
        vertices.append((x, y, apron_front(x, y) + .013 + bulge * math.sin(math.pi * t)))
for j in range(3):
    for i in range(12):
        a = j * 13 + i
        faces.append((a, a + 1, a + 14, a + 13))
make('Apron_open_tool_pocket', vertices, faces, 'apron_edge', weights(3))
stroke('Pocket_folded_top_edge', [(x, .556, apron_front(x, .556) + .025 + .024 * math.sin(math.pi * (x - .066) / .177))
       for x in [.066, .095, .125, .155, .185, .215, .243]], .004, 'apron', weights(3))
for x in [.073, .235]:
    for y in [.41, .44, .47, .50, .53]:
        stroke('Pocket_stitch_' + str(x) + '_' + str(y), [(x, y, apron_front(x, y) + .017),
               (x, y + .008, apron_front(x, y + .008) + .017)], .0012, 'stitch', weights(3))

# The wrench is an extruded open-jaw profile with bevelled edges and real thickness.
wrench_outline = [(-.009, 0), (.009, 0), (.010, .092), (.026, .108), (.026, .129),
                  (.013, .143), (.010, .120), (-.010, .120), (-.013, .143),
                  (-.026, .129), (-.026, .108), (-.010, .092)]
vertices = []
for z in [.298, .314]:
    vertices.extend((.180 + x, .525 + y, z) for x, y in wrench_outline)
count = len(wrench_outline)
faces = [tuple(reversed(range(count))), tuple(count + i for i in range(count))]
faces += [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)]
wrench = make('Steel_open_jaw_wrench', vertices, faces, 'steel', weights(3), False)
bevel = wrench.modifiers.new('Soft_metal_edges', 'BEVEL')
bevel.width = .0018
bevel.segments = 2
bpy.context.view_layer.objects.active = wrench
bpy.ops.object.modifier_apply(modifier=bevel.name)
tube('Screwdriver_steel_shaft', [((.102, .51, .301), .005, .005), ((.102, .616, .301), .005, .005)],
     'steel_edge', [weights(3)] * 2, 10)
ellipsoid('Screwdriver_shaped_handle', (.102, .650, .302), (.019, .044, .017), 'handle', 3, 18, 12)
for x in [.094, .110]:
    stroke('Screwdriver_grip_' + str(x), [(x, .628, .317), (x, .674, .317)], .0015, 'leather', weights(3))

# Irregular, low-contrast marks lie on the apron surface instead of large polka dots.
for n, (cx, cy, rx, ry) in enumerate([(-.145, .587, .024, .035), (-.186, .448, .017, .024),
                                     (-.105, .381, .021, .030)]):
    vertices = [(cx, cy, apron_front(cx, cy) + .002)]
    for i in range(11):
        a = 2 * math.pi * i / 11
        size = 1 + .18 * math.sin(i * 4.2 + n)
        x, y = cx + math.cos(a) * rx * size, cy + math.sin(a) * ry * size
        vertices.append((x, y, apron_front(x, y) + .002))
    make('Subtle_apron_work_mark_' + str(n), vertices,
         [(0, i + 1, (i + 1) % 11 + 1) for i in range(11)], 'stain', weights(3))

# Export the actual authored vertices, split normals, material colours and native bindings.
vertices, faces, colors, corner_normals, skin_indices, skin_weights, parts = [], [], [], [], [], [], []
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        continue
    mesh = obj.data
    mesh.calc_loop_triangles()
    offset = len(vertices)
    parts.append({'name': obj.name, 'vertices': len(mesh.vertices), 'triangles': len(mesh.loop_triangles)})
    for v in mesh.vertices:
        co = obj.matrix_world @ v.co
        vertices.append([co.x, co.z, -co.y])
        groups = [(int(obj.vertex_groups[g.group].name.split('_')[-1]), g.weight) for g in v.groups if g.weight > .00001]
        groups.sort(key=lambda item: -item[1])
        assert 0 < len(groups) <= 2, 'Every authored vertex must bind to one or two native joints'
        total = sum(w for _, w in groups)
        indices = [bone for bone, _ in groups] + [0] * (4 - len(groups))
        values = [w / total for _, w in groups] + [0] * (4 - len(groups))
        skin_indices.append(indices)
        skin_weights.append(values)
    for tri in mesh.loop_triangles:
        faces.append([offset + i for i in tri.vertices])
        material = mesh.materials[mesh.polygons[tri.polygon_index].material_index]
        colors.append(list(material['srgb']))
        normals = []
        for loop in tri.loops:
            n = mesh.corner_normals[loop].vector
            normals.append([n.x, n.z, -n.y])
        corner_normals.append(normals)

data = {'vertices': vertices, 'faces': faces, 'colors': colors, 'cornerNormals': corner_normals,
        'skinIndices': skin_indices, 'skinWeights': skin_weights,
        'boneIds': [ids[0] for ids in skin_indices], 'parts': parts,
        'design': 'elderly_grobo_v2_no_hat', 'nativeBase': 139, 'nativeBones': 21}
(OUT / 'authored-mesh.json').write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'authoring.blend'))
print('AUTHORED_GROBO_READY', len(vertices), 'vertices', len(faces), 'triangles', len(parts), 'parts')
