'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'dist');
const files=['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const allowed=new Set([...files,...files.map(file=>'lite/'+file),'2/index.html','2/sw.js','ios-share-check.html','ios-share-check.js','ios-share-check.css','wechat-share-test.html','wechat-share-test.js','wechat-share-sample.pdf']);
const types={'.png':'image/png','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.webmanifest':'application/manifest+json','.pdf':'application/pdf'};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const route=url.pathname==='/midianji'||url.pathname==='/midianji/'?'index.html':url.pathname==='/midianji/lite/'?'lite/index.html':url.pathname==='/midianji/2/'?'2/index.html':url.pathname.startsWith('/midianji/')?url.pathname.slice('/midianji/'.length):null;
  if(req.method!=='GET'||!allowed.has(route)){res.writeHead(404);res.end();return;}
  const type=types[path.extname(route)]||'text/html;charset=utf-8';
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(fs.readFileSync(path.join(dir,route)));
}).listen(5175,'127.0.0.1',()=>console.log('Preview ready: http://127.0.0.1:5175/midianji/'));
