"""Build one offline Discard iframe. Run with Python 3 and NumPy."""
from pathlib import Path
import numpy as np
import json,struct,base64,gzip
root=Path(__file__).resolve().parent
models=root.parent/'apex-models'
names='mid-engine-supercar muscle-coupe grand-tourer rear-engine-sports-coupe desert-raider rally-rs executive-rs classic-v8-fastback pocket-rocket street-samurai hypernova gt-estate v12-strada classic-touring-coupe'.split()
def pack(name,light=False):
    detailed=(models/(name+'.glb')).exists()
    if detailed:
        raw=(models/(name+'.glb')).read_bytes()
        end=20+struct.unpack_from('<I',raw,12)[0]
        g=json.loads(raw[20:end])
        binary=raw[end+8:]
    else:
        g=json.loads((models/(name+'.gltf')).read_text())
        binary=base64.b64decode(g['buffers'][0]['uri'].split(',')[1])
    def accessor(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
        dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
        n=3 if a['type']=='VEC3' else 1
        size=np.dtype(dtype).itemsize
        return np.ndarray((a['count'],n),dtype,binary,v.get('byteOffset',0)+a.get('byteOffset',0),
                          (v.get('byteStride',n*size),size))
    wheels=[n['translation'] for n in g['nodes'] if n['name'].lower().startswith('wheel_')]
    out=[]
    for i,mesh in enumerate(g['meshes']):
        # All cars use the same parametric tire and rim rig, including low detail.
        if detailed and i in (1,2):continue
        if not detailed and i>=6:continue
        for prim in mesh['primitives']:
            mat=g['materials'][prim['material']]['name']
            if light and (i==3 or mat.startswith(('Skin','Seat','GlassTrim','Wiper','Handle','Headliner','Screens','Seal','Trim','Gap','Frit','Mirror','Arch','Under','Carbon','Cast','Alloy_Dark'))):continue
            if mat.startswith(('Bolt','Tread','Chassis','Spring','Damper','Belt','Pedal','Carpet','Mesh_Hex','Disc','Caliper','Pad','Speaker')):continue
            if mat in ('body_paint','Paint_Green','Paint_Yellow','Paint_Maroon','Paint_Orange'):kind=1
            elif mat in ('Glass','window_glass'):kind=2
            elif mat in ('headlight','LED','Lens','Projector'):kind=3
            elif 'Red' in mat or mat=='taillight':kind=4
            elif mat.startswith(('Alloy','Chrome','Steel','Alu','metal_trim','Exhaust','Mirror','Plate')):kind=5
            else:kind=0
            pos=accessor(prim['attributes']['POSITION'])
            normal=accessor(prim['attributes']['NORMAL'])
            # Retain the solid interior and the separate animated wheel assemblies.
            if detailed:
                cell=.033 if kind==1 else .021 if kind in (3,4,5) else .042
                if light:cell=.065 if kind in (3,4,5) else .095
                _,idx=np.unique(np.round(pos/cell),axis=0,return_inverse=True)
                idx=idx.ravel()
            else:idx=np.arange(len(pos))
            tris=idx[accessor(prim['indices']).reshape(-1,3)]
            tris=tris[(tris!=np.roll(tris,1,axis=1)).all(axis=1)]
            if not len(tris):continue
            used,indices=np.unique(tris,return_inverse=True)
            def mean(data):
                return np.stack([np.bincount(idx,c)/np.bincount(idx) for c in data.T],1)[used]
            xyz=np.rint(mean(pos)*5000).astype('<i2')
            normals=mean(normal)
            normals=np.rint(normals/np.maximum(.001,np.linalg.norm(normals,axis=1,keepdims=True))*127).astype('i1')
            out.append(struct.pack('<BBHI',i if detailed else 0,kind,len(xyz),len(tris))+xyz.tobytes()+normals.tobytes()+indices.astype('<u2').tobytes())
    return dict(low=pack(name,True)['data'] if detailed and not light else None,axles=[wheels[0],wheels[2]],steering=g['nodes'][5]['translation'] if detailed else None,
                data=base64.b64encode(gzip.compress(b''.join(out),mtime=0)).decode())
page=(root/'shell.html').read_text()
scripts=['physics','cars','world','events','online','audio','game']
code='\n'.join((root/(s+'.js')).read_text() for s in scripts)
three='/*'+(root/'vendor/three.LICENSE').read_text()+'*/\n'+(root/'vendor/three.min.js').read_text()
page=page.replace('/*THREE*/',three).replace('/*GAME*/',code).replace('/*MODELS*/',json.dumps([pack(n) for n in names]))
(root.parent/'apex-racing.html').write_text(page)
print(len(page),'characters')
