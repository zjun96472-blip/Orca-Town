"""Pack the demo into one file using the Python standard library, without a CDN.

Only the browser's runtime files are embedded. Do not concatenate the project
directory: the working copy also contains unrouted and private material.
"""
from pathlib import Path
import argparse, base64, gzip, json, posixpath, re
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent if HERE.name=='model' else HERE
def b64(data):
    return base64.b64encode(data).decode('ascii')
def literal(data):
    return json.dumps(data,ensure_ascii=True,separators=(',',':')).replace('<',r'\u003c')
def build(folder,out):
    folder=folder.resolve()
    def read(name):
        f=folder/name
        if not f.is_file() or folder not in f.resolve().parents or f.resolve()!=f:raise ValueError(name)
        return f.read_bytes()
    def code(name):return read(name).decode('utf-8').replace('\r\n','\n')
    html=code('index.html').replace('__MODE__','demo')
    assert 'data-service="demo"' in html
    js={}
    def module(key):
        if key in js:return
        if not key.endswith('.js') or key.startswith('/'):raise ValueError(key)
        js[key]=None
        def dependency(m):
            url=posixpath.normpath(posixpath.join(posixpath.dirname(key),m[2]))
            module(url)
            return m[1]+'"orca/'+url+'"'
        source=re.sub(r"""(\bfrom\s*)['"](\.{1,2}/[^'"]+\.js)['"]""",dependency,code(key))
        if not key.startswith('vendor/'):
            source=source.replace("fetch('./","globalThis.orcaRead('./")
            source=re.sub(r"new GLTFLoader\(\)\.loadAsync\('(\./[\w-]+\.glb)'\)",r"globalThis.orcaRead('\1').then(r=>r.arrayBuffer()).then(a=>new GLTFLoader().parseAsync(a,''))",source)
            source=source.replace("portrait.src='./rooms/'+c.id+'.jpg'","portrait.src=globalThis.orcaPortraits[c.id]")
        js[key]='data:text/javascript;base64,'+b64(source.encode('utf-8'))
    module('main.js')
    imports={'imports':{'orca/'+k:v for k,v in js.items()}}
    for sheet in ('style','walk','visits'):
        html=re.sub('<link rel="stylesheet" href="(?:\\.)?/'+sheet+'\\.css">',lambda _: '<style>'+code(sheet+'.css')+'</style>',html)
    def inline(name):return 'data:image/jpeg;base64,'+b64(read(name+'.jpg'))
    html=re.sub(r'src="(?:\.)?/designer.jpg"','src="'+inline('designer')+'"',html)
    roles='hall college bureau atelier relay forge studio'.split()
    photos={i:inline('rooms/'+i) for i in roles}
    files=['designer.glb','town.glb','quay.bin','salute.wav','salute.bin','finish.bin','rooms/objects.mp3']
    files+=['rooms/'+i+ext for i in roles for ext in ('.glb','.mp3')]
    # Compress independently. Unopened buildings stay compressed in memory.
    blobs={'./'+k:b64(gzip.compress(read(k),compresslevel=5,mtime=0)) for k in files}
    loader="""<script>
    globalThis.orcaPortraits=PHOTOS;
    globalThis.orcaRead=(()=>{
      const files=DATA;
      return async (key,{signal}={})=>{
        signal?.throwIfAborted();
        if(!Object.hasOwn(files,key))throw Error('Missing local asset');
        const raw=atob(files[key]),data=new Uint8Array(raw.length);
        for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i);
        const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'),{signal});
        return new Response(stream);
      };
    })();
    </script>
    <script type="importmap">IMPORTS</script>
    <script type="module">import "orca/main.js"</script>"""
    loader=loader.replace('IMPORTS',literal(imports)).replace('PHOTOS',literal(photos),1).replace('=DATA;','='+literal(blobs)+';',1)
    html,n=re.subn(r'<script type="module" src="(?:\.)?/main.js"></script>',lambda _:loader,html)
    assert n==1 and 'rel="stylesheet"' not in html and 'src="/' not in html
    html=html.replace('<head>','<head>\n<!--\n'+code('vendor/LICENSE')+'\n-->')
    out.write_text(html,encoding='utf-8')
    print(out.name,len(js),'modules',len(files),'packed files',out.stat().st_size,'bytes')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=ROOT/'Orca-Town.html')
    opts=parser.parse_args()
    build(ROOT/'web',opts.out)
