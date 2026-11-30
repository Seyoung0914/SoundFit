import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
const root = process.cwd();
const types = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.xls':'application/vnd.ms-excel','.zip':'application/zip','.pdf':'application/pdf' };
createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const safe = normalize(join(root, pathname === '/' ? 'index.html' : pathname.slice(1)));
    if (safe !== root && !safe.startsWith(root + sep)) throw new Error('invalid path');
    const info = await stat(safe); if (!info.isFile()) throw new Error('not a file');
    const headers = {'Content-Type':types[extname(safe)]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':extname(safe)==='.glb'?'public, max-age=86400':'no-cache'};
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range); if (!match) {res.writeHead(416);res.end();return;}
      const start=Number(match[1]),end=Math.min(match[2]?Number(match[2]):info.size-1,info.size-1);
      if (start>end||start>=info.size) {res.writeHead(416);res.end();return;}
      headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;headers['Content-Length']=String(end-start+1);res.writeHead(206,headers);
      if (req.method==='HEAD') return res.end(); createReadStream(safe,{start,end}).pipe(res);return;
    }
    headers['Content-Length']=String(info.size);res.writeHead(200,headers);if(req.method==='HEAD')return res.end();createReadStream(safe).pipe(res);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(4173, '127.0.0.1', () => console.log('SoundFit ready at http://localhost:4173'));
