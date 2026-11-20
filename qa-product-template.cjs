const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-pipe',`--user-data-dir=${path.join(__dirname,'.browser-check')}`],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
let next=0,buffer='';const pending=new Map();let session;
browser.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let end;while((end=buffer.indexOf('\0'))>=0){const raw=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!raw)continue;const message=JSON.parse(raw);if(pending.has(message.id)){const {resolve,reject}=pending.get(message.id);pending.delete(message.id);message.error?reject(new Error(JSON.stringify(message.error))):resolve(message.result);}}});
function call(method,params={},s=session){return new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});browser.stdio[3].write(JSON.stringify({id,method,params,...(s?{sessionId:s}:{})})+'\0');});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
function assert(ok,message){if(!ok)throw new Error(message);console.log('PASS',message);}
async function waitReady(){for(let i=0;i<150;i++){if(await evaluate('!!document.querySelector(".back-to-top")'))return;await sleep(100);}throw new Error('Page initialization timeout');}
(async()=>{
 const target=await call('Target.createTarget',{url:'about:blank'},null);
 session=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true},null)).sessionId;
 await call('Page.enable');
 const catalog=JSON.parse(fs.readFileSync('data/catalog.json','utf8'));
 for(const width of [1440,390]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<760});
 for(const p of catalog.products){
 await call('Page.navigate',{url:`http://127.0.0.1:8080/produto-${p.id}.html`});await waitReady();
 const result=await evaluate(`(()=>{const p=window.productLandingData?.product;return {id:p?.id,rows:document.querySelectorAll('.lp-spec-group tbody tr').length,resources:document.querySelectorAll('.lp-resource-list>div').length,sections:document.querySelectorAll('main>section').length,overflow:document.documentElement.scrollWidth>innerWidth,missing:/undefined|NaN/.test(document.querySelector('main').textContent),form:!!document.querySelector('main>.contact .contact-form'),copy:!!document.querySelector('.hero-quote-panel .contact-form')}})()`);
 assert(result.id===p.id && result.rows===p.specs.length && result.resources===p.features.length && result.sections===8 && !result.overflow && !result.missing && result.form && result.copy,`${p.id}/${width}: shared layout, all data, both forms, no overflow ${JSON.stringify(result)}`);
 if(p.id==='itb-150'){
 await evaluate('document.querySelector(".lp-hero .lp-button").click()');
 assert(await evaluate('!document.querySelector(".hero-quote-panel").hidden && !!document.querySelector("main>.contact .contact-form")'),'Hero effect preserves contact form');
 }
 }
 }
})().then(()=>call('Browser.close',{},null)).catch(async error=>{console.error(error);process.exitCode=1;await call('Browser.close',{},null);});
setTimeout(()=>{browser.kill();process.exit(1)},60000).unref();