"""Reference-led native edits of the two neck zipper pull assemblies."""
import hashlib
import importlib.util
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(bpy.data.filepath).parent.parent
spec = importlib.util.spec_from_file_location('utekos_local_state', ROOT/'scripts/garment_state.py')
garment_state = importlib.util.module_from_spec(spec)
spec.loader.exec_module(garment_state)
OUT = ROOT / 'docs/reviews/2026-11-01-zipper-pulls'
before = json.loads((OUT / 'before.json').read_text())
assert not garment_state.compare(before, garment_state.snapshot())
product = bpy.data.collections['TechDown | product geometry']
parent = bpy.data.objects['Utekos TechDown - Havdyp']
editable = {f'{prefix} {side}' for prefix in
            ['Rubber zipper pull','Orange zipper pull cord','Zipper slider'] for side in [-1,1]}


def material_copy(source, name, roughness, specular, metallic=None):
    material = bpy.data.materials[source].copy()
    material.name = name
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Specular IOR Level'].default_value = specular
    if metallic is not None:
        shader.inputs['Metallic'].default_value = metallic
    material.diffuse_color = shader.inputs['Base Color'].default_value
    return material


grip_material = material_copy('Zippers and hardware | graphite',
                              'Zipper grips | matte graphite polymer', .65, .24)
cord_material = material_copy('Physical zipper cords | orange from reference',
                              'Zipper grip cords | orange braid', .66, .30)
slider_material = material_copy('Zippers and hardware | graphite',
                                'Neck zipper sliders | coated metal', .42, .3, .35)
logo_material = bpy.data.materials.new('Zipper grips | original orange symbol')
logo_material.use_nodes=True
shader = next(n for n in logo_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
shader.inputs['Roughness'].default_value=.62
shader.inputs['Specular IOR Level'].default_value=.18
srgb = [int('b94700'[i:i+2],16)/255 for i in (0,2,4)]
linear = [c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in srgb]
shader.inputs['Base Color'].default_value = (*linear,1)
logo_material.diffuse_color = (*linear,1)


def mesh_into(obj, vertices, faces, material):
    mesh = bpy.data.meshes.new(obj.name + ' | reference geometry')
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(material)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    obj.data = mesh
    mesh.update()


def bezier(p0,p1,p2,p3,t):
    return (1-t)**3*Vector(p0)+3*(1-t)**2*t*Vector(p1)+3*(1-t)*t*t*Vector(p2)+t**3*Vector(p3)


# Rounded taper, broad lower grip and narrow cord entry from the close-up.
segments = [
    ((0,.012),(.003,.012),(.0038,.0098),(.0046,.006)),
    ((.0046,.006),(.0056,.0025),(.0068,-.002),(.0068,-.005)),
    ((.0068,-.005),(.0068,-.0093),(.0045,-.012),(0,-.012)),
    ((0,-.012),(-.0045,-.012),(-.0068,-.0093),(-.0068,-.005)),
    ((-.0068,-.005),(-.0068,-.002),(-.0056,.0025),(-.0046,.006)),
    ((-.0046,.006),(-.0038,.0098),(-.003,.012),(0,.012)),
]
outline = [bezier(*segment,i/16) for segment in segments for i in range(16)]
grip_vertices = []
layers = [(.35,-.0018),(.65,-.0018),(.88,-.0018),(1,-.0010),
          (1,.0010),(.88,.0018),(.65,.0018),(.35,.0018)]
for scale,y in layers:
    grip_vertices.extend((p.x*scale,y,p.y*scale) for p in outline)
n = len(outline)
grip_faces = []
for row in range(len(layers)-1):
    for i in range(n):
        j=(i+1)%n
        grip_faces.append((row*n+i,row*n+j,(row+1)*n+j,(row+1)*n+i))
front,back=len(grip_vertices),len(grip_vertices)+1
grip_vertices.extend([(0,-.0018,0),(0,.0018,0)])
for i in range(n):
    j=(i+1)%n
    grip_faces.extend([(front,j,i),(back,(len(layers)-1)*n+i,(len(layers)-1)*n+j)])


def plate(vertices,faces,outline,y0,y1):
    start=len(vertices);count=len(outline)
    vertices.extend((x,y,z) for y in (y0,y1) for x,z in outline)
    faces.append(tuple(start+i for i in range(count)))
    faces.append(tuple(start+count+i for i in reversed(range(count))))
    for i in range(count):
        j=(i+1)%count
        faces.append((start+i,start+j,start+count+j,start+count+i))


def eyelet(vertices,faces):
    start=len(vertices);count=48
    for y,scale in [(-.0063,1),(-.0052,1),(-.0052,.52),(-.0063,.52)]:
        vertices.extend((.0023*scale*math.sin(math.tau*i/count),y,
                         -.0056+.0040*scale*math.cos(math.tau*i/count)) for i in range(count))
    for row in range(4):
        for i in range(count):
            j=(i+1)%count
            faces.append((start+row*count+i,start+row*count+j,
                          start+((row+1)%4)*count+j,start+((row+1)%4)*count+i))


template=bpy.data.objects['Zipper symbol | source SVG']
template.data.resolution_u=2
deps=bpy.context.evaluated_depsgraph_get()
measure=bpy.data.meshes.new_from_object(template.evaluated_get(deps))
low=Vector((min(v.co.x for v in measure.vertices),min(v.co.y for v in measure.vertices),0))
high=Vector((max(v.co.x for v in measure.vertices),max(v.co.y for v in measure.vertices),0))
center=(low+high)/2
symbol_scale=.0081/(high.x-low.x)
bpy.data.meshes.remove(measure)
added=[]
for side in [-1,1]:
    grip=bpy.data.objects[f'Rubber zipper pull {side}']
    mesh_into(grip,grip_vertices,grip_faces,grip_material)
    for modifier in list(grip.modifiers):
        grip.modifiers.remove(modifier)
    grip.location.y-=.006
    grip['reference']='Original neck zipper close-up; rounded taper and original symbol'
    grip['measurement_status']='Proportions estimated visually; no physical measurements supplied'

    slider=bpy.data.objects[f'Zipper slider {side}']
    vertices=[];faces=[]
    body=[(-.0036,.0075),(.0036,.0075),(.004,.0055),(.003,-.0038),
          (.0023,-.005),(-.0023,-.005),(-.003,-.0038),(-.004,.0055)]
    plate(vertices,faces,body,-.0038,-.0023)
    plate(vertices,faces,body,.0012,.0025)
    plate(vertices,faces,[(-.0013,.0065),(.0013,.0065),(.0013,-.002),(-.0013,-.002)],-.0023,.0012)
    eyelet(vertices,faces)
    mesh_into(slider,vertices,faces,slider_material)
    for modifier in slider.modifiers:
        if modifier.type=='BEVEL':
            modifier.width=.00015
            modifier.segments=2

    cord=bpy.data.objects[f'Orange zipper pull cord {side}']
    cord.data=cord.data.copy()
    cord.data.materials.clear();cord.data.materials.append(cord_material)
    for spline in list(cord.data.splines):
        cord.data.splines.remove(spline)
    # Continuous loop with parallel tails entering the molded grip.
    path=[(-.00115,1.6778),(-.00115,1.6870),(-.0036,1.6898),
          (-.0036,1.6934),(-.0022,1.6962),(0,1.6970),
          (.0022,1.6962),(.0031,1.6935),(.0020,1.6913),
          (.00115,1.6894),(.00115,1.6778)]
    # Smooth Catmull-Rom interpolation through the observed cord route.
    samples=[]
    for i in range(len(path)):
        p0=Vector(path[(i-1)%len(path)]);p1=Vector(path[i])
        p2=Vector(path[(i+1)%len(path)]);p3=Vector(path[(i+2)%len(path)])
        for j in range(6):
            t=j/6
            p=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)
            blend=max(0,min(1,(p.y-1.678)/.019))
            y=grip.location.y*(1-blend)+(slider.location.y-.0059)*blend
            samples.append((grip.location.x+p.x,y,p.y,1))
    spline=cord.data.splines.new('POLY');spline.points.add(len(samples)-1)
    for point,co in zip(spline.points,samples):point.co=co
    spline.use_cyclic_u=True
    cord.data.bevel_depth=.00095;cord.data.bevel_resolution=2

    logo=template.copy();logo.data=template.data.copy()
    logo.name=f'Zipper pull {side} | original Utekos symbol'
    product.objects.link(logo);logo.parent=parent
    logo.hide_render=False;logo.hide_set(False)
    logo.data.transform(Matrix.Scale(symbol_scale,4)@Matrix.Translation(-center))
    for spline in logo.data.splines:
        for point in spline.bezier_points:point.radius=1
    logo.data.extrude=.00012
    logo.data.materials.clear();logo.data.materials.append(logo_material)
    logo.rotation_euler=(math.pi/2,0,0)
    logo.location=grip.location+Vector((0,-.00183,-.002))
    logo['source_artwork']='references/Design uten navn (19) copy.svg | original symbol group'
    logo['source_sha256']=hashlib.sha256((ROOT/'references/Design uten navn (19) copy.svg').read_bytes()).hexdigest()
    logo['uniform_artwork_scale']=symbol_scale
    # Keep the evaluated artwork as native mesh; remove only numerical degeneracy.
    bpy.context.view_layer.update()
    mesh=bpy.data.meshes.new_from_object(logo.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-7)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=1e-7)
    for face in list(bm.faces):
        if face.calc_area()<1e-14:bm.faces.remove(face)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
    replacement=bpy.data.objects.new(logo.name+' | mesh',mesh)
    product.objects.link(replacement);replacement.parent=parent
    replacement.matrix_world=logo.matrix_world
    for key,value in logo.items():replacement[key]=value
    name=logo.name;bpy.data.objects.remove(logo,do_unlink=True);replacement.name=name
    added.append(replacement.name)

bpy.data.objects.remove(template,do_unlink=True)
for collection in list(bpy.data.collections):
    if collection.name.startswith('original-symbol.svg') and not collection.objects:
        bpy.data.collections.remove(collection)
bpy.context.view_layer.update()
after=garment_state.snapshot()
changed=garment_state.compare(before,after)
assert set(changed)&set(before)==editable,changed
assert set(after)-set(before)==set(added)
for name in set(before)-editable:
    assert json.dumps(before[name],sort_keys=True)==json.dumps(after[name],sort_keys=True),name
(OUT/'after.json').write_text(json.dumps(after,indent=2))
(OUT/'geometry-check.json').write_text(json.dumps({
    'changed_existing':sorted(editable),'added':added,'protected_objects':len(before)-len(editable),
    'protected_comparison':'PASS','original_artwork_sha256':hashlib.sha256((ROOT/'references/Design uten navn (19) copy.svg').read_bytes()).hexdigest(),
    'logo_color_srgb':'#b94700','artwork_scale':'uniform, no mirroring, original symbol only as photographed',
    'logo_numeric_cleanup_model_units':1e-7,
    'reference':'references/techdown-closeup-glidelas-hals-transparent-bg.png',
    'limits':['Hidden reverse sides and precise dimensions are not documented by the photographs.',
              'Long zipper tracks, sleeve pull, arm badge, fabric, seams, hood and rear pocket unchanged.']
},indent=2))
print(json.dumps({'changed_existing':sorted(editable),'added':added,'protected':len(before)-len(editable)},indent=2))
