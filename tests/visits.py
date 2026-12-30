"""Run real WebGL, pointer, keyboard and Web Audio against a demo-only town."""
from pathlib import Path
import os,sys,tempfile,threading,time,shutil,struct
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import serve

CHAPTERS=['hall','college','bureau','atelier','relay','forge','studio']
CHROME=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
def run(test):
    (ROOT/'.testing').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT/'.testing') as tmp:
        os.environ['TMPDIR']=tmp
        s=serve.create(0,True)
        assert s.inbox is None
        threading.Thread(target=s.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--mute-audio',
                    '--disable-background-networking','--disable-sync','--no-first-run','--enable-gpu',
                    *(['--use-angle=metal'] if sys.platform=='darwin' else [])])
                test(browser,'http://127.0.0.1:'+str(s.server_port)+'/')
                browser.close()
        finally:s.shutdown();s.server_close()

class Demo:
    def __init__(self,browser,origin,size=(1200,750),touch=False,hash='#walk',dpr=1):
        p=self.p=browser.new_page(viewport={'width':size[0],'height':size[1]},device_scale_factor=dpr,
            is_mobile=touch,has_touch=touch,reduced_motion='reduce' if touch else 'no-preference')
        p.set_default_timeout(13000)
        self.errors=[]
        self.requests=[]
        self.origin=origin
        def route(r):
            url=r.request.url
            if url.startswith(origin) and '/api/' not in url:
                self.requests.append(url[len(origin):])
                r.continue_()
            else:
                self.errors.append('Blocked non-demo request')
                r.abort()
        p.route('**/*',route)
        p.on('pageerror',lambda ex:self.errors.append(str(ex)[:420]))
        p.on('console',lambda m:self.errors.append(m.text[:720]) if m.type=='error' else None)
        p.goto(origin+hash,wait_until='domcontentloaded')
        assert p.locator('html').get_attribute('data-service')=='demo'
        self.js=p.evaluate
        self.key=p.keyboard.press
        self.tick=p.wait_for_timeout
        self.wait(lambda s:s['first']>0,30)
    def state(self):
        assert not self.errors,self.errors
        return self.js('window.townTest?.()')
    def wait(self,fn,limit=10):
        end=time.monotonic()+limit
        while time.monotonic()<end:
            state=self.state()
            if state and fn(state):return state
            self.tick(43)
        raise AssertionError(('timed out',state and state['visit'],state and state['walk'],self.errors))
    def visit(self,fn,limit=10):return self.wait(lambda s:fn(s['visit']),limit)['visit']
    def click(self,selector):self.p.locator(selector).click()
    def room(self,key):
        self.click('#journey')
        self.click('[data-room='+key+']')
        state=self.visit(lambda v:v['id']==key and not v['loading'])
        assert not state['playing'] and not state['audible']
        assert self.p.locator('#indoors').is_visible()
        assert self.p.locator('#story').is_hidden()
        return state
    def hold(self,key,ms):
        self.p.keyboard.down(key);self.tick(ms);self.p.keyboard.up(key)
    def check_layout(self,selector):
        invalid=self.js('''sel=>[...document.querySelectorAll(sel)].filter(b=>b.getClientRects().length).flatMap(b=>{
            const r=b.getBoundingClientRect()
            return r.left<-.8||r.top<-.8||r.bottom>innerHeight+.8||r.right>innerWidth+.8?[b.id||b.innerText]:[]
        })''',selector)
        assert invalid==[],invalid
    def close(self):
        assert not self.errors,self.errors
        self.p.close()

def explore(b,origin):
    t=Demo(b,origin)
    p=t.p;key=t.key;click=t.click
    start=t.state()['walk']
    assert not [f for f in t.requests if f.startswith('rooms/') and not f.endswith('.jpg')]
    memory=[]
    for i,name in enumerate(CHAPTERS):
        inside=t.room(name)
        assert 'rooms/'+name+'.mp3' not in t.requests
        # A shadow refresh draws a subset of the furniture a second time.
        assert 50000<inside['triangles']<140000 and inside['skiffs']==2
        assert t.state()['triangles']<270000
        t.check_layout('#indoors button,#walkControls button,header button')
        if not i:
            key('z');t.wait(lambda s:s['walk']['magnification']==2.4)
            click('#loupe');t.wait(lambda s:s['walk']['magnification']==1)
            key('l');t.visit(lambda v:v['twilight']==1)
            click('#time');t.visit(lambda v:v['twilight']==0)
        key('q')
        click('.pin[data-key="item"]')
        t.visit(lambda v:v['items'][i] and v['keepsake'] and v['effect'])
        key('m');t.visit(lambda v:not v['effect']);key('m')
        assert '纪念物' in p.locator('#memory b').text_content()
        key('q')
        loc=t.state()['walk']
        # Walk to the floor beyond the edge of the carpet.
        p.mouse.click(600,548)
        t.visit(lambda v:v['destination'])
        t.wait(lambda s: s['walk']['z']<loc['z']-.7)
        t.visit(lambda v:not v['destination'])
        key('v'); t.wait(lambda s:s['walk']['following'])
        key('v'); key('r')
        t.hold('w',500)
        t.wait(lambda s:s['walk']['speed']<.01)
        before=t.state()['walk']
        key('t')
        t.visit(lambda v:v['playing'] and v['line']==0 and v['audible'])
        t.visit(lambda v:v['expression']>.67)
        key('Space')
        frozen=t.visit(lambda v:v['paused'])
        assert not frozen['audible']
        t.tick(220)
        assert abs(t.state()['visit']['time']-frozen['time'])<.02
        key('Space'); t.visit(lambda v:v['audible'])
        key('m');t.visit(lambda v:not v['audible'] and not v['voice'])
        key('m');t.visit(lambda v:v['audible'] and v['voice'])
        key('e');t.visit(lambda v:v['line']==1 and v['audible'])
        click('#advance');t.visit(lambda v:v['line']==2 and v['audible'])
        key('e');t.visit(lambda v:v['choosing'] and not v['audible'])
        t.check_layout('#story button,#subtitle')
        key('1');t.visit(lambda v:v['line']==3 and v['audible'] and v['replies'][i]==0)
        key('e');t.visit(lambda v:not v['playing'] and not v['audible'])
        after=t.state()['walk']
        for k in ['x','z','yaw','pitch']:assert abs(after[k]-before[k])<.01
        click('#restartStory')
        t.visit(lambda v:v['playing'])
        for step in [1,2,'choice']:
            key('e')
        click('#answers button:last-child')
        t.visit(lambda v:v['line']==4 and v['audible'] and v['replies'][i]==1)
        key('Escape')
        t.visit(lambda v:not v['playing'] and v['id']==name)
        assert not t.state()['visit']['audible']
        click('#returnStreet')
        t.visit(lambda v:v['id']==None)
        t.tick(170)
        out=t.state()
        for k in ['x','z','yaw','pitch']:assert abs(start[k]-out['walk'][k])<.002
        assert not out['visit']['audio']
        memory.append(out['memory'])
        print('PASS',name,'self-guided, click and keyboard walk, collect, voice, mouth, pause, mute, two endings, return, dispose',flush=True)
    assert t.state()['visit']['replies']==[1]*7
    # First exposure of off-camera avatar parts can warm a few extra buffers.
    assert max(m['geometries'] for m in memory)-min(m['geometries'] for m in memory)<=16,memory
    assert max(m['textures'] for m in memory)-min(m['textures'] for m in memory)<=1,memory
    assert t.state()['walk']['stamps']==7
    assert len([a for a in t.requests if a.startswith('rooms/') and a.endswith('.jpg')])==7
    p.reload(wait_until='domcontentloaded')
    t.visit(lambda v:v['stories']==7 and all(v['items']),25)
    key('j');click('#finale')
    t.wait(lambda s:s['celebrating'] and not s['walk'])
    key('Escape')
    t.wait(lambda s:not s['celebrating'])
    key('j');click('[data-room=hall]')
    t.visit(lambda v:v['id']=='hall')
    key('Escape');key('p')
    t.wait(lambda s:not s['walk'])
    assert len([a for a in t.requests if a.endswith('.mp3') and not a.endswith('objects.mp3')])==7
    print('PASS chapter and keepsake persistence, invitations from panorama, unlocked fireworks',flush=True)
    t.close()

def continuous(b,origin):
    t=Demo(b,origin)
    t.room('hall')
    t.tick(1500)
    assert not t.state()['visit']['playing']
    t.click('#restartStory')
    for i in range(3):
        t.visit(lambda v:v['line']==i and v['audible'] and v['time']>.34)
        print('Cue',i,t.p.locator('#subtitle').text_content(),flush=True)
    t.visit(lambda v:v['choosing'])
    t.tick(1820)
    assert t.state()['visit']['choosing']
    t.key('2')
    t.visit(lambda v:v['line']==4 and v['audible'])
    t.visit(lambda v:not v['playing'] and v['id']=='hall' and not v['audible'])
    print('PASS uninterrupted Mandarin performance, indefinite choice, selected ending, free exploration',flush=True)
    t.close()

if __name__=='__main__':
    run(continuous if '--continuous' in sys.argv else explore)
