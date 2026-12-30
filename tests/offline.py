"""Launch the portable HTML with the browser completely offline."""
from pathlib import Path
import sys,os,shutil
from playwright.sync_api import sync_playwright
file=Path(sys.argv[1] if len(sys.argv)>1 else 'Orca-Town.html').resolve()
CHROME=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--mute-audio','--enable-gpu','--disable-background-networking','--disable-sync','--no-first-run',*(['--use-angle=metal'] if sys.platform=='darwin' else [])])
 c=browser.new_context(offline=True,viewport={'width':1120,'height':630},device_scale_factor=1)
 pg=c.new_page();errors=[];bad=[]
 def note(s):
  text=s.replace('\n',' ')[:185]
  errors.append(text);print('ERROR',text,flush=True)
 pg.on('pageerror',lambda e:note(str(e)))
 pg.on('console',lambda e: note(e.text) if e.type=='error' else None)
 pg.on('request',lambda r:bad.append(r.url[:65]) if not r.url.startswith(('data:','blob:',file.as_uri())) else None)
 pg.set_default_timeout(20000)
 pg.goto(file.as_uri()+'#visits',wait_until='domcontentloaded')
 assert pg.locator('html').get_attribute('data-service')=='demo'
 pg.locator('#visits').wait_for()
 assert pg.locator('#visitList [data-room]').count()==7
 for key in ('hall','college','bureau','atelier','relay','forge','studio'):
  pg.locator('[data-room='+key+']').click()
  pg.wait_for_function("key=>townTest()?.visit?.id===key&&!townTest().visit.loading",arg=key)
  assert not pg.evaluate("townTest().visit.playing")
  pg.keyboard.press('t')
  pg.wait_for_function('townTest()?.visit.audible && townTest().visit.time>.24')
  print('PASS',key,pg.locator('#speaker').text_content(),pg.evaluate("townTest().visit.triangles"),flush=True)
  pg.keyboard.press('Escape');pg.keyboard.press('Escape')
  pg.wait_for_function('!townTest().visit.id')
  pg.keyboard.press('j')
 pg.keyboard.press('Escape');pg.keyboard.press('w')
 pg.keyboard.press('f')
 pg.wait_for_function('townTest().celebrating')
 assert not errors and not bad,(errors,bad)
 print('PASS standalone, no server, no external resources, dialogue and fireworks')
 browser.close()
