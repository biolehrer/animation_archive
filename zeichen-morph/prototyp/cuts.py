import subprocess, os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage
CH = '人口大心我爱学家谢熊'
T = list(range(0, 621, 20))
def run(font, mesh, tag):
    env = dict(os.environ, V='netz', MESH=json.dumps(mesh), NODE_PATH=subprocess.check_output(['npm','root','-g']).decode().strip())
    subprocess.run(['node','seq.cjs',CH,font,f'/tmp/morphtools/cu-{tag}',','.join(map(str,T))],env=env,check=True)
    res = {}
    for i,ch in enumerate(CH):
        comp=[];holes=[]
        for t in T:
            a = np.array(Image.open(f'/tmp/morphtools/cu-{tag}-{t}.png').convert('L').crop((276*i,0,276*i+256,256)))
            ink = a < 128
            lab, n = ndimage.label(ink, np.ones((3,3)))
            sizes = ndimage.sum(ink, lab, range(1,n+1)); n = int((sizes>=4).sum())
            bg, m = ndimage.label(~ink)
            border = set(np.unique(np.concatenate([bg[0],bg[-1],bg[:,0],bg[:,-1]])))
            hs = ndimage.sum(~ink, bg, range(1,m+1))
            h = sum(1 for j in range(m) if (j+1) not in border and hs[j]>=3)
            comp.append(n); holes.append(h)
        base_c = max(comp[0], comp[-1]); base_h = max(holes[0], holes[-1])
        ec = sum(max(0,c-base_c) for c in comp); eh = sum(max(0,h-base_h) for h in holes)
        res[ch] = (ec, eh)
    return res
for font in ['kai','serif']:
    for tag, mesh in [('b1',{'blur':1}),('b12',{'blur':1.2})]:
        r = run(font, mesh, f'{font}{tag}')
        print(font, tag, ' '.join(f'{k}{v[0]}/{v[1]}' for k,v in r.items()), 'sum', sum(v[0] for v in r.values()), sum(v[1] for v in r.values()))
