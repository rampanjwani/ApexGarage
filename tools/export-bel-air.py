"""Run with Blender 2.79b, --disable-autoexec, after loading the 2.49 source.
Export evaluated geometry only. Never save into the original file.
"""
import bpy, bmesh, json, collections, os

def islands(me):
    roots=list(range(len(me.vertices)))
    def root(x):
        while roots[x]!=x:
            roots[x]=roots[roots[x]]
            x=roots[x]
        return x
    for e in me.edges:
        a,b=e.vertices
        roots[root(a)]=root(b)
    return [root(i) for i in range(len(roots))]

def classify(name,pts):
    x,y,z=[(max(t)+min(t))/2 for t in zip(*pts)]
    s='L' if x>0 else 'R'
    if name in ('Wheels','Tires'):
        return ('F' if y<0 else 'R')+s+name
    if name in ('HeadLigh','HeadLightG','LantFB','LantR','WindShWipers'):
        return name+s
    if name in ('Doors','DoorHext','DoorInt','MirrorExt','Windows','WindShSide') or (
        name in ('TrimS','CabinTrim','DoorHint') and -.94<y<.275):
        return 'Door'+s
    if name=='Steering' and min(p.y for p in pts)>-.62 and z>.75:
        return 'SteeringWheel'
    if name=='Engine':
        if y>.95:return 'Differential'
        if y>-.45:return 'DriveShaft'
        if z>.86 and abs(x)<.14 and -1.73<y<-1.4:return 'AirCleaner'
        if x<-.26 and y> -1.42 and z>.8:return 'Battery'
    return name

def bake_tires(scene, obj):
    # Blender Internal evaluates both original ORCO Clouds slots, including
    # noise1's colour ramp. The temporary UV layer is only a bake destination.
    scene.layers=[True]*20
    for ob in scene.objects:ob.select=False
    scene.objects.active=obj
    obj.select=True
    uv=obj.data.uv_textures.new(name='TireBake')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=66,island_margin=.025)
    bpy.ops.object.mode_set(mode='OBJECT')
    image=bpy.data.images.new('TireBake',512,512,alpha=False)
    for f in obj.data.polygons:
        if obj.material_slots[f.material_index].name=='TiresBlack':
            obj.data.uv_textures.active.data[f.index].image=image
    scene.render.bake_type='TEXTURE'
    scene.render.bake_margin=6
    scene.render.use_bake_selected_to_active=False
    scene.render.use_bake_clear=True
    if 'FINISHED' not in bpy.ops.object.bake_image():
        raise RuntimeError('Tire bake failed')
    image.filepath_raw=os.path.abspath('.bench/tires.png')
    image.file_format='PNG'
    image.save()

def xyz(p):
    return [p.x,p.z,-p.y]

def loose_geometry(me):
    # Preserve non-surface data without drawing lines across the bodywork.
    used={i for f in me.polygons for i in f.vertices}
    edges=[list(e.vertices) for e in me.edges if e.is_loose]
    points=[v.index for v in me.vertices if v.index not in used]
    vertices=set(points).union(i for edge in edges for i in edge)
    return dict(edges=edges,points=points,positions={i:xyz(me.vertices[i].co) for i in sorted(vertices)})

os.makedirs('.bench',exist_ok=True)
materials={}
for m in bpy.data.materials:
    if m.name=='floor1':continue
    materials[m.name]=dict(diffuse=list(m.diffuse_color),alpha=m.alpha,
        diffuseIntensity=m.diffuse_intensity,specular=m.specular_intensity,hardness=m.specular_hardness,
        mirror=m.raytrace_mirror.use,reflect=m.raytrace_mirror.reflect_factor)
bake_tires(bpy.context.scene,bpy.data.objects['BelAir56 Tires'])
parts=collections.OrderedDict()
loose={}
for o in bpy.data.objects:
    if not o.name.startswith('BelAir56 '):continue
    me=o.to_mesh(bpy.context.scene,True,'RENDER')
    me.transform(o.matrix_world)
    extra=loose_geometry(me)
    if extra['points'] or extra['edges']:loose[o.name]=extra
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.calc_normals_split()
    roots=islands(me)
    sets=collections.defaultdict(list)
    for v in me.vertices:sets[roots[v.index]].append(v.co)
    keys={k:classify(o.name[9:],pts) for k,pts in sets.items()}
    for f in me.polygons:
        name=keys[roots[f.vertices[0]]]
        mat=o.material_slots[f.material_index].name
        ids,verts,normals,indices,uvs=parts.setdefault((name,mat),({},[],[],[],[]))
        for i in f.loop_indices:
            loop=me.loops[i]
            n=loop.normal
            uv=()
            if me.uv_layers.active and mat!='TiresWhite':
                u,v=me.uv_layers.active.data[i].uv
                # Keep UVTex verbatim. Only the new bake needs a glTF V flip.
                uv=(u,1-v if mat=='TiresBlack' else v)
            key=(o.name,loop.vertex_index,tuple(n),uv)
            if key not in ids:
                ids[key]=len(ids)
                x,y,z=me.vertices[loop.vertex_index].co
                verts.extend((x,z,-y))
                normals.extend((n.x,n.z,-n.y))
                uvs.extend(uv)
            indices.append(ids[key])
result=[[key[0],key[1],v,n,i,uv] for key,(_,v,n,i,uv) in parts.items()]
with open('.bench/bel-air-settings.json','w') as out:
    json.dump(dict(materials=materials,loose=loose),out,separators=(',',':'))
with open('.bench/bel-air.json','w') as out:json.dump(result,out,separators=(',',':'))
print(len(result),sum(len(x[4])//3 for x in result))
