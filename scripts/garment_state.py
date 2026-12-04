"""Snapshot the protected source/evaluated garment and material dependencies."""
import bpy
import numpy as np
import hashlib
import json

EDITABLE=set()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def coordinates(items,prop,count):
    array=np.empty(len(items)*count,dtype=np.float32)
    items.foreach_get(prop,array)
    return digest(array.tobytes())


def mesh_hash(data):
    ids=np.empty(len(data.loops),dtype=np.int32);data.loops.foreach_get('vertex_index',ids)
    mats=np.empty(len(data.polygons),dtype=np.int32);data.polygons.foreach_get('material_index',mats)
    return {
        'vertices':coordinates(data.vertices,'co',3),
        'loop_indices':digest(ids.tobytes()),'polygon_materials':digest(mats.tobytes()),
        'polygon_sizes':[p.loop_total for p in data.polygons],
        'smooth':[p.use_smooth for p in data.polygons],
        'uvs':{layer.name:coordinates(layer.data,'uv',2) for layer in data.uv_layers},
    }


def value(item):
    if isinstance(item,(str,int,float,bool)) or item is None:return item
    if isinstance(item,bpy.types.ID):return item.name
    try:return list(item)
    except TypeError:return str(item)


def material_state(material):
    nodes=[]
    if material.node_tree:
        for node in material.node_tree.nodes:
            entry={'name':node.name,'type':node.bl_idname,'inputs':[(s.name,value(s.default_value)) for s in node.inputs if hasattr(s,'default_value')]}
            if node.type=='TEX_IMAGE' and node.image:
                im=node.image
                entry['image']={'name':im.name,'size':list(im.size),'space':im.colorspace_settings.name,'packed':digest(im.packed_file.data) if im.packed_file else im.filepath}
            nodes.append(entry)
    return {'name':material.name,'nodes':nodes,'links':[(link.from_node.name,link.from_socket.name,link.to_node.name,link.to_socket.name) for link in material.node_tree.links] if material.node_tree else []}


def snapshot():
    product=bpy.data.collections['TechDown | product geometry']
    deps=bpy.context.evaluated_depsgraph_get()
    result={}
    materials={}
    for obj in product.objects:
        if obj.name in EDITABLE:continue
        state={'type':obj.type,'matrix':[list(row) for row in obj.matrix_world],'parent':obj.parent.name if obj.parent else None,'properties':{k:value(v) for k,v in obj.items()}}
        if obj.type=='MESH':state['source']=mesh_hash(obj.data)
        if obj.type in {'MESH','CURVE'}:
            ev=bpy.data.meshes.new_from_object(obj.evaluated_get(deps),preserve_all_data_layers=True,depsgraph=deps)
            state['evaluated']=mesh_hash(ev);bpy.data.meshes.remove(ev)
            for material in obj.data.materials:
                if material not in materials:materials[material]=material_state(material)
            state['materials']=[materials[m] for m in obj.data.materials]
        result[obj.name]=state
    return result


def compare(before,after):
    keys=set(before) | set(after)
    # JSON checkpoints convert tuples to lists; compare their canonical values.
    return [key for key in sorted(keys) if json.dumps(before.get(key),sort_keys=True)!=json.dumps(after.get(key),sort_keys=True)]


def identity_objects(path, scene=None):
    """Låste hasher for merket på armen. Grunnformer med egen godkjent merkeplassering (variants) velges
    med scene-egenskapen de er merket med; alle andre filer bruker hovedmodellens lås (objects)."""
    lock = json.loads(open(path, encoding='utf-8').read())
    scene = scene or bpy.context.scene
    matches = [v for v in lock.get('variants', {}).values() if scene.get(v['scene_property'])]
    if len(matches) > 1:
        raise RuntimeError('Filen passer flere merkelåser: ' + ', '.join(v['scene_property'] for v in matches))
    return matches[0]['objects'] if matches else lock['objects']
