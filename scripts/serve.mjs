import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(import.meta.dirname,'..',process.env.SERVE_DIST==='1'?'dist':'.');
const mime = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const server = http.createServer(async (req,res)=> {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root,`.${pathname === '/' ? '/index.html':pathname}`);
    const relative = file.slice(root.length+1);
    if (!file.startsWith(root+sep) || relative.split(sep).some(x=>x.startsWith('.')) || !['index.html','manifest.webmanifest','manifest.en.webmanifest','service-worker.js','app','data','assets'].includes(relative.split(sep)[0])) { res.writeHead(404);res.end('Not found');return; }
    if (!(await stat(file)).isFile()) throw new Error();
    res.writeHead(200, {'Content-Type':mime[extname(file)] || 'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(await readFile(file));
  } catch { res.writeHead(404);res.end('Not found'); }
});
server.listen(Number(process.env.PORT || 4173),'127.0.0.1',()=>{
  const base = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Moamon · public alpha\n  Play       ${base}\n  Demo (EN)  ${base}?lang=en&mode=demo\n  체험 (KO)  ${base}?lang=ko&mode=demo\n  Ctrl+C to stop`);
});
server.on('error',err=> { console.error(err.message); process.exitCode=1; });
