"""Utilidades de modelado procedural para Blender (bpy). Z arriba, frente = -Y."""
import bpy, bmesh, math, random
from math import sin, cos, pi, sqrt
from mathutils import Vector as V, Matrix, Quaternion, Euler
from mathutils.bvhtree import BVHTree

def sstep(a, b, x):
    t = max(0., min(1., (x - a) / (b - a))) if a != b else float(x > a)
    return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def spow(x, e): return math.copysign(abs(x) ** e, x)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

# articulaciones del luchador (lado izquierdo)
SH, EL, WR, HP, KN, AN = V((.375,0,1.36)), V((.375,0,1.06)), V((.375,0,.79)), V((.135,0,.80)), V((.135,0,.45)), V((.135,0,.10))

class MB:
    """Acumulador de malla: vertices, caras, uv, region y pesos."""
    def __init__(s): s.v, s.f, s.uv, s.reg, s.w = [], [], [], [], []
    def add(s, geo, region=0, weights=None, xf=None, flip=False):
        vs, fs, uvs = geo; o = len(s.v)
        vs = [V(v) for v in vs]
        if xf is not None: vs = [xf @ v for v in vs]
        # orientar normales hacia fuera, pieza a pieza
        bm = bmesh.new(); bv = [bm.verts.new(v) for v in vs]
        keep = []
        for i, f in enumerate(fs):
            if len(set(f)) != len(f): continue
            try: bf = bm.faces.new([bv[k] for k in f]); bf.index = len(keep); keep.append(i)
            except ValueError: pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        flips = {}
        for bf in bm.faces:

            flips[bf.index] = (bf.verts[0], bf.verts[1])
        idx = {x: i for i, x in enumerate(bv)}
        for k, i in enumerate(keep):
            f = list(fs[i]); u = list(uvs[i]); a, b = idx[flips[k][0]], idx[flips[k][1]]
            n = len(f); p = f.index(a)
            if (f[(p + 1) % n] != b) != flip: f.reverse(); u.reverse()
            s.f.append([o + x for x in f]); s.uv.append(u); s.reg.append(region)
        bm.free()
        s.v += vs
        for v in vs: s.w.append(weights(v) if callable(weights) else (weights or {}))
        return s
    def obj(s, name, mats=None, ao=None, uv1=True, sharp=None, color_ao=False):
        me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in s.v], [], s.f); me.update()
        for p in me.polygons: p.use_smooth = True
        if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
        uv = me.uv_layers.new(name='UVMap')
        flat = [c for f in s.uv for (a, b) in f for c in (a, 1 - b)]
        uv.data.foreach_set('uv', flat)
        aov = ao if ao else [1.] * len(s.v)
        if uv1:
            l = me.uv_layers.new(name='UV1'); arr = []
            for f, r in zip(s.f, s.reg):
                for i in f: arr += [(r + .5) / 16, 1 - aov[i]]
            l.data.foreach_set('uv', arr)
        if color_ao:
            c = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
            c.data.foreach_set('color', [x for a in aov for x in (a, a, a, 1.)])
            me.color_attributes.active_color = c
        for m in (mats or []): me.materials.append(m)
        if mats and len(mats) > 1:
            used = sorted(set(s.reg)); me.materials.clear()
            for r in used: me.materials.append(mats[r])
            me.polygons.foreach_set('material_index', [used.index(r) for r in s.reg])
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        names = sorted({k for w in s.w for k in w})
        g = {k: ob.vertex_groups.new(name=k) for k in names}
        for i, w in enumerate(s.w):
            t = sum(w.values()) or 1
            for k, x in w.items():
                if x > 1e-3: g[k].add([i], x / t, 'REPLACE')
        return ob

# ---------- primitivas: devuelven (verts, faces, uvs por esquina)
def grid(rings, closed=True, cap0=True, cap1=True, us=1., vs=1.):
    n = len(rings[0]); vv = [p for r in rings for p in r]; f = []; u = []
    L = [0.]
    for a, b in zip(rings, rings[1:]):
        L.append(L[-1] + sum((V(p) - V(q)).length for p, q in zip(a, b)) / n)
    T = L[-1] or 1
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            f.append([i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j])
            a, b, c, d = j/n*us, (j+1)/n*us, L[i]/T*vs, L[i+1]/T*vs
            u.append([(a, c), (b, c), (b, d), (a, d)])
    for on, i, w in ((cap0, 0, 0), (cap1, len(rings)-1, vs)):
        if on and closed:
            c = sum((V(p) for p in rings[i]), V((0,0,0))) / n; vv.append(c); ci = len(vv)-1
            for j in range(n):
                k = (j+1) % n; f.append([i*n+j, i*n+k, ci]); u.append([(j/n*us, w), ((j+1)/n*us, w), ((j+.5)/n*us, w)])
    return vv, f, u

def ring(c, rx, ry, n=20, e=1., z=None):
    """anillo horizontal superelíptico"""
    c = V(c); return [c + V((rx*spow(sin(2*pi*j/n), e), -ry*spow(cos(2*pi*j/n), e), 0)) for j in range(n)]

def lathe(prof, n=32, e=1., cap0=True, cap1=True, us=1, vs=1, sy=1.):
    return grid([ring((0, 0, z), max(r, 1e-4), max(r, 1e-4)*sy, n, e) for r, z in prof], True, cap0, cap1, us, vs)

def ell(c, r, nu=20, nv=12, p=2., rot=None):
    """elipsoide / superelipsoide (p>2 = más cuadrado)"""
    R = []; c = V(c)
    for i in range(nv + 1):
        t = pi * (i + .02) / (nv + .04); row = []
        for j in range(nu):
            a = 2*pi*j/nu; d = V((sin(t)*sin(a), -sin(t)*cos(a), -cos(t)))
            k = (abs(d.x)**p + abs(d.y)**p + abs(d.z)**p) ** (-1/p)
            q = V((d.x*k*r[0], d.y*k*r[1], d.z*k*r[2]))
            row.append(c + (rot @ q if rot is not None else q))
        R.append(row)
    return grid(R)

def frames(pts):
    pts = [V(p) for p in pts]; T = []
    for i in range(len(pts)):
        T.append((pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized())
    up = V((0, -1, 0)) if abs(T[0].y) < .9 else V((1, 0, 0))
    n = (up - T[0]*up.dot(T[0])).normalized(); out = []
    for t in T:
        n = (n - t*n.dot(t)).normalized(); out.append((t, n, t.cross(n)))
    return pts, out

def tube(pts, rad, n=14, e=1., cap0=True, cap1=True, us=1, vs=1, closed_path=False, twist=0):
    """tubo a lo largo de una curva. rad: lista de r ó (rn, rb)"""
    pts, F = frames(pts); R = []
    for i, (p, (t, a, b)) in enumerate(zip(pts, F)):
        r = rad[i] if isinstance(rad, (list, tuple)) else rad
        r = r if isinstance(r, tuple) else (r, r); tw = twist*i/len(pts)
        R.append([p + a*r[0]*spow(cos(2*pi*j/n+tw), e) + b*r[1]*spow(sin(2*pi*j/n+tw), e) for j in range(n)])
    return grid(R, True, cap0, cap1, us, vs)

def round_ends(pts, r, k=4):
    """añade casquetes redondos a una polilínea de radio constante/lista"""
    pts = [V(p) for p in pts]; r = list(r) if isinstance(r, (list, tuple)) else [r]*len(pts)
    a = (pts[0]-pts[1]).normalized(); b = (pts[-1]-pts[-2]).normalized()
    P0 = [pts[0]+a*r[0]*cos(pi/2*i/k) for i in range(k)]; R0 = [max(.001, r[0]*sin(pi/2*i/k)) for i in range(k)]
    P1 = [pts[-1]+b*r[-1]*sin(pi/2*(i+1)/k) for i in range(k)]; R1 = [max(.001, r[-1]*cos(pi/2*(i+1)/k)) for i in range(k)]
    return P0+pts+P1, R0+r+R1

def cap_tube(pts, r, n=12, e=1., k=4, **kw):
    p, q = round_ends(pts, r, k); return tube(p, q, n, e, **kw)

def bez(p, n=12):
    p = [V(x) for x in p]; o = []
    for i in range(n+1):
        t = i/n; q = p[:]
        while len(q) > 1: q = [a.lerp(b, t) for a, b in zip(q, q[1:])]
        o.append(q[0])
    return o

def torus(c, R, r, nu=32, nv=10, rot=None, a0=0, a1=2*pi, e=1., rb=None):
    """toro en el plano XZ (de cara a -Y)"""
    full = a1 - a0 > 2*pi - .01; m = nu if full else nu+1; rows = []; c = V(c); rb = rb or r
    for i in range(m + (1 if full else 0)):
        a = a0 + (a1-a0)*(i % nu if full else i)/nu; d = V((sin(a), 0, cos(a))); row = []
        for j in range(nv):
            b = 2*pi*j/nv; q = d*(R + r*spow(cos(b), e)) + V((0, -1, 0))*rb*spow(sin(b), e)
            row.append(c + (rot @ q if rot is not None else q))
        rows.append(row)
    if not full: return grid(rows)
    vv = [p for r_ in rows[:-1] for p in r_]; f = []; u = []
    for i in range(nu):
        for j in range(nv):
            k = (j+1) % nv; i2 = (i+1) % nu
            f.append([i*nv+j, i*nv+k, i2*nv+k, i2*nv+j]); u.append([(i/nu, j/nv), (i/nu, (j+1)/nv), ((i+1)/nu, (j+1)/nv), ((i+1)/nu, j/nv)])
    return vv, f, u

def from_bm(bm):
    bm.verts.index_update(); vs = [v.co.copy() for v in bm.verts]; f = [[v.index for v in p.verts] for p in bm.faces]
    bm.free(); return vs, f, box_uv(vs, f)

def box_uv(vs, fs, s=1.):
    out = []
    for f in fs:
        a, b, c = vs[f[0]], vs[f[1]], vs[f[2]]; n = (V(b)-V(a)).cross(V(c)-V(a)); k = max(range(3), key=lambda i: abs(n[i]))
        out.append([((vs[i][1], vs[i][2]) if k == 0 else (vs[i][0], vs[i][2]) if k == 1 else (vs[i][0], vs[i][1])) for i in f])
    return out

def rbox(c, size, bev=.05, seg=3, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:]+bm.verts[:], offset=min(bev, min(size)*.49), segments=seg, profile=.5, affect='EDGES')
    M = Matrix.Translation(V(c)) @ (rot.to_matrix().to_4x4() if rot is not None else Matrix()); bmesh.ops.transform(bm, matrix=M, verts=bm.verts[:])
    return from_bm(bm)

def solid(obj):
    """malla evaluada de un objeto temporal"""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    vs = [obj.matrix_world @ v.co for v in me.vertices]; fs = [list(p.vertices) for p in me.polygons]
    bpy.data.meshes.remove(me); return vs, fs, box_uv(vs, fs)

def _place(geo, M):
    v, f, u = geo; return [M @ p for p in v], f, u
def place(geo, loc=(0,0,0), rot=(0,0,0), scale=1.):
    s = scale if isinstance(scale, (tuple, list)) else (scale,)*3
    return _place(geo, Matrix.LocRotScale(V(loc), Euler(rot), V(s)))

STAND = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))   # plano XY -> XZ mirando a -Y
def extrude(poly, depth=.1, bevel=.02, res=2, holes=()):
    """polígono 2D (x,z) extruido con bisel, centrado en y=0"""
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for P in (poly, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = True
        for q, p in zip(s.points, P): q.co = (p[0], p[1], 0, 1)
    cu.extrude = depth/2; cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel
    ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    g = solid(ob); bpy.data.objects.remove(ob); return weld(_place(g, STAND))

def weld(geo, d=1e-4):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in geo[0]]
    for f in geo[1]:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=d); return from_bm(bm)

def text3d(txt, font, size=1., depth=.1, bevel=.02, res=1, spacing=1.):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.font = font; cu.size = size
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = depth/2; cu.bevel_depth = bevel; cu.bevel_resolution = res
    cu.resolution_u = 4; cu.space_character = spacing
    ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    g = solid(ob); bpy.data.objects.remove(ob); return weld(_place(g, STAND))

def fuse(geos, voxel=.02, smooth=4, ratio=.5, factor=.5, tris=None):
    """une piezas como arcilla: remesh voxel + suavizado + decimado"""
    mb = MB()
    for g in geos: mb.add(g)
    ob = mb.obj('t', uv1=False)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    if smooth: m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = factor
    if tris:
        bpy.context.view_layer.update(); n = len(solid(ob)[1])*2; ratio = min(1, tris/max(1, n))
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    bpy.context.view_layer.update(); g = solid(ob); bpy.data.objects.remove(ob); return g

def star_poly(n=5, R=1., r=.5, a0=pi/2, rnd=0):
    P = []
    for i in range(2*n):
        q = R if i % 2 == 0 else r; a = a0 + pi*i/n; P.append((q*cos(a), q*sin(a)))
    if rnd:
        o = []
        for i, p in enumerate(P):
            a, b = V(P[i-1]), V(P[(i+1) % len(P)]); p = V(p); k = rnd
            o += [tuple(q[:2]) for q in bez([p.lerp(a, k), p, p.lerp(b, k)], 4)]
        P = o
    return P

def ao_bake(mb, rays=40, dist=.5, others=(), floor=None, strength=1., gmin=.0, bias=.004):
    """oclusión ambiental por vértice con BVH"""
    vs = list(mb.v); fs = [list(f) for f in mb.f]
    for o in others:
        k = len(vs); vs += o.v; fs += [[i+k for i in f] for f in o.f]
    if floor is not None:
        k = len(vs); vs += [V((-60,-60,floor)), V((60,-60,floor)), V((60,60,floor)), V((-60,60,floor))]; fs.append([k,k+1,k+2,k+3])
    bvh = BVHTree.FromPolygons(vs, fs); N = [V((0,0,0)) for _ in mb.v]
    for f in mb.f:
        n = V((0,0,0))
        for i in range(1, len(f)-1): n += (mb.v[f[i]]-mb.v[f[0]]).cross(mb.v[f[i+1]]-mb.v[f[0]])
        if n.length > 0: n.normalize()
        for i in f: N[i] += n
    D = []; g = (sqrt(5)-1)/2
    for i in range(rays):
        r = sqrt((i+.5)/rays); a = 2*pi*i*g; D.append((r*cos(a), r*sin(a), sqrt(max(0, 1-r*r))))
    out = []
    for p, n in zip(mb.v, N):
        if n.length < 1e-6: out.append(1.); continue
        n = n.normalized(); t = n.orthogonal().normalized(); b = n.cross(t); h = 0.; o = p + n*bias
        for x, y, z in D:
            q = bvh.ray_cast(o, t*x+b*y+n*z, dist)
            if q[0] is not None: h += (1 - q[3]/dist)
        out.append(max(gmin, 1 - strength*h/rays))
    return out

def material(name, color=(1,1,1), rough=.5, metal=0., emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    m.use_backface_culling = True
    return m
def hexc(h):
    c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)

def armature(name, bones):
    """bones: {nombre: (padre, head, tail)}"""
    ar = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, ar); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for n, (p, h, t) in bones.items():
        b = ar.edit_bones.new(n); b.head = V(h); b.tail = V(t)
        if p: b.parent = ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob
def skin(ob, arm):
    ob.parent = arm; m = ob.modifiers.new('arm', 'ARMATURE'); m.object = arm

# ---------- animación: poses en ejes de la armadura (X izq., -Y frente, Z arriba)
def R(x=0, y=0, z=0): return Euler((x, y, z), 'XYZ').to_quaternion()
def _frame(d, pole):
    d = d.normalized(); h = d.cross(pole).normalized(); return Matrix((d, h, d.cross(h))).transposed()
def ik(root, target, L1, L2, pole, rd1, rd2, rpole):
    """IK de dos huesos: devuelve rotaciones (armadura) de ambos huesos"""
    d = target - root; D = max(abs(L1-L2)+.01, min(d.length, (L1+L2)*.995)); d.normalize()
    p = (pole - d*pole.dot(d)).normalized(); c = (L1*L1 + D*D - L2*L2) / (2*L1*D); c = max(-1, min(1, c))
    k = d*c + p*sqrt(1-c*c); k2 = (d*D - k*L1)
    h = d.cross(p).normalized()
    def fr(x): return Matrix((x.normalized(), h, x.normalized().cross(h))).transposed()
    def fr0(x):
        q = (rpole - x*rpole.dot(x)).normalized(); hh = x.cross(q).normalized(); return Matrix((x, hh, x.cross(hh))).transposed()
    a = fr(k) @ fr0(rd1.normalized()).transposed(); b = fr(k2) @ fr0(rd2.normalized()).transposed()
    return a.to_quaternion(), b.to_quaternion()

class Rig:
    def __init__(s, arm, limbs):
        """limbs: {nombre: (b1,b2,b3, polo_reposo)}"""
        s.arm, s.limbs = arm, limbs; s.B = arm.data.bones; s.order = [b.name for b in s.B]
        s.rest = {b.name: b.matrix_local.to_3x3().to_quaternion() for b in s.B}
        s.h = {b.name: b.head_local.copy() for b in s.B}; s.par = {b.name: b.parent.name if b.parent else None for b in s.B}
    def solve(s, pose):
        """pose: 'loc': V, 'rot': {hueso: quat local}, 'ik': {limb: (target, pole, quat_extremo_en_armadura|None, relativo_a)}"""
        D = {}; P = {}; loc = pose.get('loc', V((0,0,0))); rot = pose.get('rot', {}); eff = {}
        for l, spec in pose.get('ik', {}).items(): eff[s.limbs[l][0]] = (l, spec)
        world = {}
        for n in s.order:
            p = s.par[n]
            P[n] = P[p] + D[p] @ (s.h[n]-s.h[p]) if p else s.h[n].copy()
            if not p or n == 'hips': P[n] = P[n] + (loc if n == 'hips' or 'hips' not in s.B else V((0,0,0)))
            base = D[p] if p else Quaternion()
            if n in eff:
                l, (t, pole, q, rel) = eff[n]; b1, b2, b3, rp = s.limbs[l]
                if rel: t = P[rel] + D[rel] @ (V(t)-s.h[rel]); pole = D[rel] @ V(pole)
                v1, v2 = s.h[b2]-s.h[b1], s.h[b3]-s.h[b2]
                a, b = ik(P[n], V(t), v1.length, v2.length, V(pole), v1, v2, V(rp))
                world[b1], world[b2] = a, b
                if q is not None: world[b3] = (D[rel] @ q) if rel else q
            D[n] = world[n] if n in world else base @ rot.get(n, Quaternion())
        out = {}
        for n in s.order:
            p = s.par[n]; l = (D[p].inverted() @ D[n]) if p else D[n]
            out[n] = s.rest[n].inverted() @ l @ s.rest[n]
        return out, loc
    def bake(s, name, fn, dur, loop=True, fps=30, step=1):
        act = bpy.data.actions.new(name); s.arm.animation_data_create(); s.arm.animation_data.action = act
        N = round(dur*fps); prev = {}
        for f in range(0, N+1, step):
            q, loc = s.solve(fn((f % N if loop else f)/N))
            for n, x in q.items():
                pb = s.arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
                if n in prev and prev[n].dot(x) < 0: x = -x
                prev[n] = x; pb.rotation_quaternion = x; pb.keyframe_insert('rotation_quaternion', frame=f)
            if 'hips' in s.B:
                pb = s.arm.pose.bones['hips']; pb.location = s.rest['hips'].inverted() @ loc; pb.keyframe_insert('location', frame=f)
        tr = s.arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
        s.arm.animation_data.action = None
        for pb in s.arm.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = V((0,0,0))

def export(path, anim=False, sel=None):
    kw = dict(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_animations=anim, export_texcoords=True,
              export_normals=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE')
    if anim: kw.update(export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True, export_def_bones=False)
    bpy.ops.export_scene.gltf(**kw)

def shatter(geo, reg, n, inner):
    """corta una malla cerrada en n trozos cerrados; las caras del corte llevan la región `inner`"""
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in geo[0]]
    for f in geo[1]:
        if len(set(f)) == len(f):
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces: f.material_index = reg
    size = lambda b: max((max(v.co[i] for v in b.verts)-min(v.co[i] for v in b.verts)) for i in range(3)) if b.verts else 0
    bits = [bm]
    while len(bits) < n:
        bits.sort(key=size); b = bits.pop(); c = sum((v.co for v in b.verts), V((0,0,0)))/len(b.verts)
        ext = [max(v.co[i] for v in b.verts)-min(v.co[i] for v in b.verts) for i in range(3)]; ax = V([x*x*random.uniform(.6,1.4) for x in ext]).normalized()
        no = (ax + V([random.uniform(-.45,.45) for _ in range(3)])).normalized(); out = []
        for sgn in (1, -1):
            q = b.copy(); r = bmesh.ops.bisect_plane(q, geom=q.verts[:]+q.edges[:]+q.faces[:], dist=1e-5, plane_co=c, plane_no=no*sgn, clear_inner=True)
            ed = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]
            for f in bmesh.ops.edgeloop_fill(q, edges=ed)['faces']: f.material_index = inner
            if q.faces: bmesh.ops.recalc_face_normals(q, faces=q.faces[:]); out.append(q)
        b.free(); bits += out
    return bits
