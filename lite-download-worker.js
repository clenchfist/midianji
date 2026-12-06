// The attachment URL carries only an expiring random token. Keep the export
// in memory rather than placing the keybook in a URL, a cache or a request.
const liteDownloads=new Map();
const downloadToken=/^[0-9a-f]{32}$/;
const exportMaxAge=60_000;
function dropExpiredDownloads(now=Date.now()){
  for(const [id,item] of liteDownloads)if(item.until<=now)liteDownloads.delete(id);
}
self.addEventListener('message',event=>{
  const data=event.data,source=event.source;
  if(!data||!source?.id||typeof data.id!=='string'||!downloadToken.test(data.id))return;
  const page=new URL(source.url);
  if(page.origin!==BASE.origin||(page.pathname!==BASE.pathname&&page.pathname!==new URL(INDEX).pathname))return;
  if(data.type==='lite-cancel-download'){
    if(liteDownloads.get(data.id)?.clientId===source.id)liteDownloads.delete(data.id);
    return;
  }
  if(data.type!=='lite-prepare-download'||!event.ports[0])return;
  const {id,text,name}=data;
  if(typeof text!=='string'||!text.length||text.length>8192||
     typeof name!=='string'||name.length>140||!name.endsWith('.itbook.txt')||
     /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(name))return;
  const now=Date.now();
  dropExpiredDownloads(now);
  if(liteDownloads.has(id)||liteDownloads.size>=32)return;
  const item={clientId:source.id,text,name,until:now+exportMaxAge};
  liteDownloads.set(id,item);
  setTimeout(()=>{if(liteDownloads.get(id)===item)liteDownloads.delete(id);},exportMaxAge);
  event.ports[0].postMessage({id});
});

function serveLiteDownload(event,url){
  if(url.pathname!==BASE.pathname&&url.pathname!==new URL(INDEX).pathname)return false;
  if(!url.searchParams.has('lite-download'))return false;
  dropExpiredDownloads();
  const id=url.searchParams.get('lite-download');
  const item=downloadToken.test(id)?liteDownloads.get(id):null;
  const headers={
    'Cache-Control':'no-store',
    'Content-Type':'text/plain; charset=utf-8',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff'
  };
  // A different tab cannot redeem the token. Some navigation clients omit
  // the initiating client ID, so the random single-use token remains required.
  if(!item||event.request.mode!=='navigate'||(event.clientId&&event.clientId!==item.clientId)){
    event.respondWith(new Response('下载链接已失效，请回到密电机 Lite 重新导出',{status:404,headers}));
    return true;
  }
  liteDownloads.delete(id);
  const filename=encodeURIComponent(item.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase());
  headers['Content-Disposition']='attachment; filename="midianji.itbook.txt"; filename*=UTF-8'+"''"+filename;
  event.respondWith(new Response(item.text,{headers}));
  return true;
}
