"""Bake the four local Vinish.Dev GLBs into the self-contained racing page."""
import base64, gzip, json, struct
from pathlib import Path
import numpy as np

root = Path(__file__).parent
def encode(name):
    data = (root / (name + '.glb')).read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    scene = json.loads(data[20:end])
    def read(index):
        a = scene['accessors'][index]
        v = scene['bufferViews'][a['bufferView']]
        dtype = {5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
        n = 3 if a['type']=='VEC3' else 1
        size = np.dtype(dtype).itemsize
        return np.ndarray((a['count'],n),dtype,data,end+8+v.get('byteOffset',0)+a.get('byteOffset',0),
                          (v.get('byteStride',n*size),size))
    parts = []
    for node in scene['nodes'][:5]:
        for p in scene['meshes'][node['mesh']]['primitives']:
            m = scene['materials'][p['material']]['name']
            if m.startswith(('Seat','Belt','Screen','Headliner','Carpet','Pedal','Speaker','Skin','Spring','Damper','Chassis','Bolt','Tread','Disc','Pad','Under','Cast','Caliper','Mesh_Hex')): continue
            paint = m.startswith('Paint') and m!='Paint_Black'
            mat = 1 if paint else 2 if m in ('Mirror','Glass') else 3 if 'Red' in m else 4 if m in ('LED','Lens','Reflector') else 5 if m.startswith(('Alloy','Chrome','Steel','Alu','Exhaust','Plate')) else 6 if m.startswith(('Tyre','Sidewall')) else 0
            pos = read(p['attributes']['POSITION']).copy()
            norm = read(p['attributes']['NORMAL']).copy()
            if 'rotation' in node:
                pos *= [-1,1,-1]
                norm *= [-1,1,-1]
            pos += node.get('translation',[0,0,0])
            # Cluster adjacent vertices within each material and preserve smooth normals.
            cell = .043 if paint else .023 if mat in (3,4) else .037
            _,inv = np.unique(np.round(pos/cell),axis=0,return_inverse=True)
            inv = inv.reshape(-1)
            faces = inv[read(p['indices']).reshape(-1,3)]
            faces = faces[(faces != np.roll(faces,1,axis=1)).all(axis=1)]
            if not len(faces): continue
            used, idx = np.unique(faces,return_inverse=True)
            def average(v):
                return np.stack([np.bincount(inv,c)/np.bincount(inv) for c in v.T],1)[used]
            xyz = np.rint(average(pos)*5000).astype('<i2')
            n = average(norm)
            normals = np.rint(n/np.maximum(.001,np.linalg.norm(n,axis=1,keepdims=True))*127).astype('i1')
            parts.append(struct.pack('<BHI',mat,len(xyz),len(faces))+xyz.tobytes()+normals.tobytes()+idx.astype('<u2').tobytes())
    return base64.b64encode(gzip.compress(b''.join(parts),mtime=0)).decode()

cars = [encode(n) for n in ['mid-engine-supercar','muscle-coupe','rear-engine-sports-coupe','grand-tourer']]
page = root.parent/'apex-racing.html'
before,rest = page.read_text().split('/* meshes */')
page.write_text(before+'/* meshes */'+json.dumps(cars)+'/* end meshes */'+rest.split('/* end meshes */')[1])
