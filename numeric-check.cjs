'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto, createHash, hkdfSync, createDecipheriv } = require('node:crypto');

const root = __dirname;
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const standalone = read('source2.html');
const hosted = read('dist/lite/index.html');
for (const html of [standalone, hosted]) {
  for (const tag of ['script', 'style']) {
    for (const [, body] of html.matchAll(new RegExp('<'+tag+'[^>]*>([\\s\\S]*?)</'+tag+'>','g'))) {
      assert(html.includes("'sha256-"+createHash('sha256').update(body).digest('base64')+"'"));
      if (tag === 'script') new vm.Script(body);
    }
  }
}
const core = standalone.match(/<script id="translator-core">([\s\S]*?)<\/script>/)[1];
assert.doesNotMatch(core, /SHUFFLE|new Uint32Array\(COUNT\)|AES-CTR|decodeShort|legacyOnly/);
assert.equal(JSON.parse(read('dist/lite/manifest.webmanifest')).name, '密电机 Lite');
assert(!standalone.includes('<span>娱乐用途</span>'));
const context = { crypto:webcrypto, TextEncoder, TextDecoder, Uint8Array, btoa, atob };
const { Book, inspect, isMessage } = vm.runInNewContext(core+';InformationTranslator', context);

(async()=>{
  // Public test keys only.
  const seed = new Uint8Array(32).map((_,i)=>i+1);
  const book = await Book.create(seed);
  const other = await Book.create();
  const imported = await Book.restore(await book.export('公开测试密码本'));
  const short = '你好', message = '今晚八点老地方见';
  const testCases = [short,message,'\uFEFF简體𠮷\u0000 English 👋\n第二行','𠮷'.repeat(20000)];
  const unique = new Set();
  const suffixes = new Set();
  for(let i=0;i<80;i++){
    const text = i<testCases.length?testCases[i]:message;
    const cipher = await book.encode(text);
    assert.match(cipher,/^[A-Za-z0-9]+$/);
    assert(!unique.has(cipher)); unique.add(cipher);
    if(text===message)suffixes.add(cipher.slice(-6));
    assert.equal(await imported.decode(cipher),text);
  }
  assert(suffixes.size>=75);
  const cipher = await book.encode(short);
  const {version,packet} = inspect(cipher);
  assert.equal(version,8);
  assert.equal(packet.length,36);
  const nonce=packet.subarray(0,12);
  const key=Buffer.from(hkdfSync('sha256',seed,nonce,'INFO-TRANSLATOR/LITE/8/KEYS',34));
  assert.deepEqual(Buffer.from(packet.subarray(13,15)),key.subarray(32));
  const decipher=createDecipheriv('aes-256-gcm',key.subarray(0,32),nonce,{authTagLength:16});
  decipher.setAAD(Buffer.concat([Buffer.from('INFO-TRANSLATOR/LITE/8/CONTENT/'),packet.subarray(0,15)]));
  decipher.setAuthTag(packet.subarray(-16));
  const payload=Buffer.concat([decipher.update(packet.subarray(15,-16)),decipher.final()]);
  assert.deepEqual(payload,Buffer.from([1,0x4f,0x60,0x59,0x7d]));
  assert(await isMessage(cipher,book));
  assert(!await isMessage(cipher,other));
  await assert.rejects(()=>other.decode(cipher),/密码本错误/);
  await assert.rejects(()=>book.decode(cipher.slice(0,-3)));
  for(let i=0;i<cipher.length;i++){
    const tampered=cipher.slice(0,i)+(cipher[i]==='0'?'1':'0')+cipher.slice(i+1);
    await assert.rejects(()=>book.decode(tampered));
  }
  await assert.rejects(()=>book.decode('0'.repeat(71001)),/长度/);
  await assert.rejects(()=>book.decode('IB1.abcdefgh.example'));
  await assert.rejects(()=>book.encode('𠮷'.repeat(20001)),/20,000/);
  await assert.rejects(()=>book.encode('\uD800'),/无效字符/);
  const samples = await Promise.all([short,message].map(async text=>({text,length:(await book.encode(text)).length})));
  book.destroy(); imported.destroy(); other.destroy();
  await assert.rejects(()=>book.encode(short),/重新选择/);
  console.log('PASS Lite v8: independent AES-GCM verification, wrong key, tamper and truncation rejection, random output, Unicode and length limits');
  console.log(JSON.stringify(samples));
})().catch(error=>{console.error(error);process.exitCode=1;});
