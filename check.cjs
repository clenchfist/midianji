'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const root=path.resolve(__dirname),dir=path.join(root,'dist'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const allowed=['.nojekyll','2','lite','apple-touch-icon.png','icon-192.png','icon-512.png','index.html','manifest.webmanifest','sw.js'].sort();
assert.deepEqual(fs.readdirSync(dir).sort(),allowed);
for(const tag of ['script','style'])for(const match of html.matchAll(new RegExp('<'+tag+'[^>]*>([\\s\\S]*?)</'+tag+'>','g'))){assert(html.includes("'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'"));if(tag==='script')new vm.Script(match[1]);}
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.webmanifest'),'utf8'));assert.equal(manifest.name,'密电机');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
const worker=fs.readFileSync(path.join(dir,'sw.js'),'utf8');new vm.Script(worker);assert(worker.includes("request.mode==='navigate'"));assert(html.includes("connect-src 'none'"));
async function checkLocalAttachment(scope,script){
  const listeners={},origin='https://example.invalid',page=origin+scope;
  const client={id:'test-tab',url:page};
  const timers=[];
  vm.runInNewContext(script,{URL,Response,self:{location:{href:page+'sw.js'},addEventListener:(type,fn)=>listeners[type]=fn},
    setTimeout:fn=>timers.push(fn),fetch:()=>assert.fail('Attachment must never reach the network'),caches:{open:()=>assert.fail('Attachment must not be cached')}});
  const prepare=(id,source=client)=>{
    let ack;
    listeners.message({source,data:{type:'lite-prepare-download',id,name:'安卓测试.itbook.txt',text:'synthetic fixture'},ports:[{postMessage:value=>ack=value}]});
    return ack?.id;
  };
  const request=(id,clientId='test-tab',mode='navigate')=>{
    let response;
    listeners.fetch({request:{method:'GET',mode,url:page+'?lite-download='+id},clientId,respondWith:value=>response=value});
    return response;
  };
  const id='a'.repeat(32);
  assert.equal(prepare(id,{...client,url:origin+'/elsewhere/'}),undefined);
  assert.equal(request(id).status,404);
  assert.equal(prepare(id),id);
  assert.equal(request(id,'test-tab','cors').status,404);
  assert.equal(request(id,'another-tab').status,404);
  const response=request(id);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.match(response.headers.get('content-disposition'),/attachment; filename="midianji.itbook.txt"; filename\*=UTF-8''%E5/);
  assert.equal(await response.text(),'synthetic fixture');
  assert.equal(request(id).status,404,'A download token can be used only once');
  const canceled='b'.repeat(32);
  assert.equal(prepare(canceled),canceled);
  listeners.message({source:client,data:{type:'lite-cancel-download',id:canceled}});
  assert.equal(request(canceled).status,404);
  const expired='c'.repeat(32);
  assert.equal(prepare(expired),expired);timers.at(-1)();
  assert.equal(request(expired).status,404);
}
const source=html.match(/<script id="translator-core">([\s\S]*?)<\/script>/)[1];
const context=vm.createContext({crypto:webcrypto,TextEncoder,btoa,atob,Uint8Array,Uint32Array,DataView,BigInt});vm.runInContext(source+';globalThis.api=InformationTranslator',context);
(async()=>{
  await checkLocalAttachment('/midianji/',worker);
  await checkLocalAttachment('/midianji/lite/',fs.readFileSync(path.join(dir,'lite/sw.js'),'utf8'));
  const book=await context.api.Book.create(),raw=await book.export('发布检查'),restored=await context.api.Book.restore(raw),other=await context.api.Book.create();
  const lightweight=await context.api.Book.createFile('手机生成检查');
  const generated=await context.api.Book.restore(lightweight);
  assert.equal(JSON.parse(lightweight).name,'手机生成检查');
  assert.equal(await generated.decode(await generated.encode('文件兼容检查')),'文件兼容检查');
  generated.destroy();
  const text='发布检查：简體𠮷 English 123 👋\n第二行';const cipher=await book.encode(text);
  assert.equal(await restored.decode(cipher),text);assert(!cipher.includes('.'));assert.notEqual(await book.encode(text),cipher);
  await assert.rejects(()=>other.decode(cipher),{message:'密码本错误'});await assert.rejects(()=>restored.decode(cipher.slice(0,-8)));
  const max='𠮷'.repeat(20000);assert.equal(await restored.decode(await book.encode(max)),max);
  book.destroy();restored.destroy();other.destroy();
  console.log('PASS release files, script syntax, CSP, phone manifest, encryption round trip, wrong book, truncation, maximum length');
})().catch(error=>{console.error(error);process.exitCode=1;});
