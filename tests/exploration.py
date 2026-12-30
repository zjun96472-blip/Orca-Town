"""Visit the exhibits with real keys, clicks and pointer drags in a demo town."""
from visits import Demo,CHAPTERS,run
from math import pi

def tour(b,origin):
    t=Demo(b,origin)
    p=t.p
    def turn(amount):
        # Stay on the canvas, off the labels.
        x=600-amount*750/2.89/2
        p.mouse.move(x,233);p.mouse.down()
        p.mouse.move(1200-x,233,steps=8);p.mouse.up()
        t.tick(120)
    start=t.state()['walk']
    for i,name in enumerate(CHAPTERS):
        t.room(name)
        for j,angle in enumerate((0,-pi/2,pi/2)):
            t.key('r')
            if angle:turn(angle)
            assert abs(t.state()['walk']['yaw']-angle)<.01
            if not t.state()['visit']['pins']:t.key('q')
            pin=p.locator('.pin[data-key=note'+str(j)+']')
            pin.wait_for(state='visible')
            title=pin.locator('span').inner_text()
            pin.click()
            v=t.visit(lambda v:v['notes'][i]&(1<<j))
            assert not v['playing'] and not v['audible']
            assert p.locator('#memory b').inner_text()==title
            t.key('q')
        t.key('r');t.key('q')
        t.click('.pin[data-key=item]')
        t.visit(lambda v:v['items'][i])
        if name=='relay':
            for threshold in (.175,.6,1.025):
                t.visit(lambda v:abs(v['elapsed']-threshold)<.065 and v['response'][0]<-.055)
            t.visit(lambda v:v['elapsed']>1.28 and not v['keepsake'])
            t.visit(lambda v:v['elapsed']>2.6 and v['keepsake'])
        if name=='studio':
            t.visit(lambda v:.04<v['elapsed']<.28 and not v['keepsake'])
            t.visit(lambda v:v['keepsake'])
        assert p.locator('#discover span').inner_text()=='探索 4/4'
        t.key('q');t.key('r')
        # The host occupies the left half of the entrance view. Click the
        # actual geometry (no marker), then resume exactly where we stood.
        w=t.state()['walk']
        px=600-1.29*555/(w['z']+.57-.28)
        p.mouse.click(px,348)
        t.visit(lambda v:v['playing'] and v['audible'])
        t.key('Escape')
        t.visit(lambda v:not v['playing'] and not v['audible'])
        assert abs(w['z']-t.state()['walk']['z'])<.001
        # Walk towards the host and talk via the proximity prompt.
        turn(-.34)
        p.keyboard.down('w')
        t.visit(lambda v:v['near']=='talk',4)
        p.keyboard.up('w')
        t.key('e');t.visit(lambda v:v['playing'])
        t.key('Escape')
        t.key('r')
        turn(pi)
        t.visit(lambda v:v['near']=='exit')
        t.key('e')
        t.visit(lambda v:v['id'] is None)
        assert all(t.state()['walk'][k]==start[k] for k in ('x','z','yaw','pitch'))
        print('PASS',name,'all four exhibits, geometry pick, talk via E, turn to leave by the door',flush=True)
    p.reload(wait_until='domcontentloaded')
    t.visit(lambda v:v['notes']==[7]*7 and all(v['items']),25)
    t.close()
    print('PASS all 28 discoveries survive reload')

if __name__=='__main__':run(tour)
