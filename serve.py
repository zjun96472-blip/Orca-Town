"""Serve just the interactive WebGL town from a loopback port. Python 3.9+."""
import argparse, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT=Path(__file__).resolve().parent/'web'
TYPES={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8',
       '.css':'text/css; charset=utf-8','.bin':'application/octet-stream',
       '.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wav':'audio/wav','.jpg':'image/jpeg'}
class Server(ThreadingHTTPServer):
    request_queue_size=48
    inbox=None
    def handle_error(self,*args):pass
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        host='127.0.0.1:'+str(self.server.server_port)
        if self.headers.get_all('Host')!=[host] or self.client_address[0]!='127.0.0.1':
            return self.send_error(403)
        if self.headers.get('Sec-Fetch-Site') not in (None,'none','same-origin'):
            return self.send_error(403)
        item=self.server.files.get(self.path.split('?',1)[0])
        if item is None or item.resolve()!=item or not item.is_file():return self.send_error(404)
        data=item.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',TYPES[item.suffix])
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(data)

def create(port,demo=True):
    if not demo:raise ValueError('The standalone town uses simulated data only.')
    http=Server(('127.0.0.1',port),Handler)
    http.files={'/'+p.relative_to(ROOT).as_posix():p for p in ROOT.rglob('*') if p.suffix in TYPES and p.is_file() and p.resolve()==p}
    http.files['/']=ROOT/'index.html'
    return http

if __name__=='__main__':
    arg=argparse.ArgumentParser()
    arg.add_argument('--port',type=int,default=4176)
    arg.add_argument('--demo',action='store_true',help='Compatibility flag. Always enabled.')
    arg.add_argument('--open',action='store_true')
    arg.add_argument('--cinema',action='store_true')
    args=arg.parse_args()
    with create(args.port) as server:
        url='http://127.0.0.1:'+str(server.server_port)+'/'+('#visits4k' if args.cinema else '')
        print(url,flush=True)
        if args.open:threading.Timer(.25,lambda:webbrowser.open(url)).start()
        try:server.serve_forever()
        except KeyboardInterrupt:pass
