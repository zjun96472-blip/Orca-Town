"""Exercise touch controls, small screens and the return trip to the harbour."""
from visits import Demo,run

def touch(b,origin):
    d=Demo(b,origin,size=(390,844),touch=True)
    p=d.p
    def tap(s):p.locator(s).tap()
    def size(w,h):
        p.set_viewport_size({'width':w,'height':h})
        d.tick(190)
    sizes=[(320,568),(360,740),(390,844),(425,935),(568,320),(667,375),(768,1024),(844,390),(1024,775)]
    def check(selector):
        result=d.js('''s=>[...document.querySelectorAll(s)].filter(v=>v.getClientRects().length).flatMap(e=>{
          const b=e.getBoundingClientRect(),mid=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
          return b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||!e.contains(mid)||
          e.scrollWidth>e.clientWidth+2?[[e.id||e.className,b.left,b.top,b.width,b.height,mid?.id,e.scrollWidth]]:[]
        })''',selector)
        assert not result,(p.viewport_size,result)
    for wh in sizes:
        size(*wh);check('#journey,.tools button,#pad,#jump,#walkControls button,#atlas,#leave')
    size(390,844)
    tap('#journey')
    for wh in sizes:
        size(*wh)
        assert d.js('visits.scrollWidth<=visits.clientWidth+1'),(wh,'overflow')
    size(390,844)
    tap('[data-room=studio]')
    d.visit(lambda v:v['id']=='studio' and not v['loading'])
    for wh in sizes:
        size(*wh)
        check('.tools button,#pad,#jump,#walkControls button,#indoors button')
    size(390,844)
    # Direct walking with a finger tap, then concurrent joystick and free look.
    z=d.state()['walk']['z']
    p.touchscreen.tap(190,614)
    d.wait(lambda s:s['walk']['z']<z-.34)
    tap('#rescue')
    pad=p.locator('#pad').bounding_box()
    x=pad['x']+pad['width']/2;y=pad['y']+pad['height']/2
    c=p.context.new_cdp_session(p)
    def send(k,*points):
        c.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[
            {'id':i+1,'x':x,'y':y} for i,(x,y) in enumerate(points)]})
    send('touchStart',(x,y))
    send('touchStart',(x,y),(217,384))
    for j in range(1,10):send('touchMove',(x,y-4*j),(217+6*j,384+2*j))
    d.wait(lambda s:s['walk']['speed']>1.3 and s['walk']['yaw']>.15)
    send('touchEnd')
    d.wait(lambda s:s['walk']['speed']<.01)
    tap('#rescue')
    tap('#discover')
    tap('.pin[data-key=item]')
    d.visit(lambda v:v['items'][6] and v['effect'])
    tap('#restartStory')
    d.visit(lambda v:v['playing'] and v['audible'] and not v['effect'])
    tap('#pauseStory')
    d.visit(lambda v:v['paused'])
    for wh in sizes:
        size(*wh);check('#story button');d.check_layout('#subtitle,.sceneTop small,.sceneTop b')
    tap('#pauseStory')
    for _ in range(3):tap('#advance')
    d.visit(lambda v:v['choosing'])
    for wh in sizes:
        size(*wh);check('#story button');d.check_layout('#subtitle,#speaker')
    tap('#answers button:first-child')
    d.visit(lambda v:v['line']==3 and v['audible'])
    tap('#skipStory')
    d.visit(lambda v:not v['playing'] and not v['audible'])
    tap('.indoorLabel');tap('[data-room=bureau]')
    d.visit(lambda v:v['id']=='bureau' and not v['playing'])
    tap('#returnStreet')
    d.visit(lambda v:not v['id'])
    d.close()
    print('PASS nine touch sizes, floor, movement and look, audio, story, choices, revisits')
if __name__=='__main__':run(touch)
