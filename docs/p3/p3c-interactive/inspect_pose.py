import bpy,json
s=bpy.context.scene
r=bpy.data.objects['Utekos TechDown - Havdyp']
print('CONTROL',dict(r))
for frame in [1,49,97,157,205,273]:
 s.frame_set(frame)
 bpy.context.view_layer.update()
 report={}
 for o in bpy.data.collections['TechDown | product geometry'].objects:
  if o.type=='MESH' and len(o.data.vertices)>10000:
   ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
   mesh=ev.to_mesh()
   zs=[(ev.matrix_world@v.co).z for v in mesh.vertices]
   report[o.name]={'z':[min(zs),max(zs)],'keys':{k.name:k.value for k in o.data.shape_keys.key_blocks if k.value} if o.data.shape_keys else {}}
   ev.to_mesh_clear()
 print('POSE',frame,json.dumps(report))
