"""Read-only source inventory. Run in Blender 2.79b with the 2.49 original open."""
import bpy, bmesh, json, hashlib, os, collections, struct

scene = bpy.context.scene
def sha(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()

def slots(owner):
    result = []
    for i, slot in enumerate(owner.texture_slots):
        if not slot or not slot.texture:
            continue
        tex = slot.texture
        img = getattr(tex, 'image', None)
        result.append(dict(slot=i, name=tex.name, type=tex.type,
            active=bool(owner.use_textures[i]), coords=slot.texture_coords,
            maps=[p[8:] for p in dir(slot) if p.startswith('use_map_') and getattr(slot,p)],
            image=img.name if img else None))
    return result

def inventory(me):
    used = set(v for f in me.polygons for v in f.vertices)
    return dict(vertices=len(me.vertices), faces=len(me.polygons),
                faceVertices=len(used), looseEdges=sum(e.is_loose for e in me.edges),
                triangles=sum(len(f.vertices)-2 for f in me.polygons),
                uvs=[layer.name for layer in me.uv_layers],
                colors=[layer.name for layer in me.vertex_colors])

def xyz(p):
    return [p[0],p[2],-p[1]]

def evaluated(o,mode):
    me = o.to_mesh(scene,True,mode)
    me.transform(o.matrix_world)
    info = inventory(me)
    # Keep a fingerprint of untriangulated geometry to compare viewport and render.
    h=hashlib.sha256()
    for v in me.vertices:
        h.update(struct.pack('<3f',*v.co))
    for f in me.polygons:
        h.update(struct.pack('<II',f.material_index,len(f.vertices)))
        h.update(struct.pack('<%dI'%len(f.vertices),*f.vertices))
    info['geometryHash']=h.hexdigest()
    if mode=='RENDER':
        used=set(v for face in me.polygons for v in face.vertices)
        info['looseLines']=[[xyz(me.vertices[i].co) for i in edge.vertices] for edge in me.edges if edge.is_loose]
        info['loosePoints']=[xyz(v.co) for v in me.vertices if v.index not in used]
        uv=[]
        for layer in me.uv_layers:
            coords=set(tuple(t.uv) for t in layer.data)
            uv.append(dict(name=layer.name,distinct=len(coords)))
        info['uvContents']=uv
        info['sourceUVs']=[list(t.uv) for layer in me.uv_layers for t in layer.data]
        info['faceImages']=sorted(set(f.image.name for layer in me.uv_textures for f in layer.data if f.image))
        bm=bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(me)
        bm.free()
        me.calc_normals_split()
        if me.uv_layers.active:
            info['triangleUV']=[[list(me.uv_layers.active.data[i].uv) for i in f.loop_indices] for f in me.polygons]
        # Keep source object identity. No web part classification or merging.
        info['positions']=[xyz(v.co) for v in me.vertices]
        info['corners']=[[f.material_index,list(f.vertices),
                          [xyz(me.loops[i].normal) for i in f.loop_indices]] for f in me.polygons]
        info['degenerate']=sum(f.area==0 for f in me.polygons)
    bpy.data.meshes.remove(me)
    return info

report=dict(source=sha(bpy.data.filepath),blender=bpy.app.version_string,
    scenes=[s.name for s in bpy.data.scenes],actions=[a.name for a in bpy.data.actions],
    objects=[],other=[],images=[],materials=[],worlds=[],unusedMeshes=[m.name for m in bpy.data.meshes if not m.users],
    textures=[dict(name=t.name,type=t.type,users=t.users,image=getattr(getattr(t,'image',None),'name',None)) for t in bpy.data.textures])
report['backgrounds']=[bg.image.name for screen in bpy.data.screens for area in screen.areas
                       for space in area.spaces if space.type=='VIEW_3D'
                       for bg in space.background_images if bg.image]
for world in bpy.data.worlds:
    report['worlds'].append(dict(name=world.name,textures=slots(world)))
for i in bpy.data.images:
    report['images'].append(dict(name=i.name,path=i.filepath,packed=bool(i.packed_file),
        exists=os.path.isfile(bpy.path.abspath(i.filepath)),users=i.users))
for m in bpy.data.materials:
    report['materials'].append(dict(name=m.name, diffuse=list(m.diffuse_color), alpha=m.alpha,
        diffuseIntensity=m.diffuse_intensity,mirror=m.raytrace_mirror.use,reflect=m.raytrace_mirror.reflect_factor,
        specular=m.specular_intensity,hardness=m.specular_hardness, textures=slots(m)))
for o in bpy.data.objects:
    if o.name=='Floor' or o.type in ('CAMERA','LAMP','EMPTY'):
        report['other'].append(dict(name=o.name,type=o.type,geometry=inventory(o.data) if o.type=='MESH' else None))
        continue
    entry=dict(name=o.name,kind=o.type,mesh=o.data.name,hidden=o.hide_render,animated=bool(o.animation_data),
        materials=[s.name for s in o.material_slots],modifiers=[m.type for m in o.modifiers],
        raw=inventory(o.data) if o.type=='MESH' else None,
        preview=evaluated(o,'PREVIEW'),render=evaluated(o,'RENDER'))
    report['objects'].append(entry)
os.makedirs('.bench',exist_ok=True)
with open('.bench/bel-air-source.json','w') as out:
    json.dump(report,out,separators=(',',':'))
print('Read',len(report['objects']),'vehicle objects')
