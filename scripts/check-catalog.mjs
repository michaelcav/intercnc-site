import fs from 'node:fs';
import assert from 'node:assert/strict';

const catalog = JSON.parse(fs.readFileSync(new URL('../data/catalog.json', import.meta.url)));
assert.equal(catalog.products.length, 33);
assert.equal(new Set(catalog.products.map(p => p.id)).size, catalog.products.length);
for (const product of catalog.products) {
  assert.ok(product.specs.length > 0, product.id);
  assert.ok(fs.existsSync(new URL(`../produto-${product.id}.html`, import.meta.url)));
  for (const image of product.gallery) assert.ok(fs.existsSync(new URL(`../assets/${image}`, import.meta.url)), image);
}
const base = process.env.CATALOG_TEST_URL || 'http://127.0.0.1:8765';
const target = await fetch('http://127.0.0.1:9224/json/new?about:blank', {method: 'PUT'}).then(r => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, {once:true}));
let sequence = 0;
const pending = new Map();
const errors = [];
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const entry = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) entry?.reject(new Error(JSON.stringify(message.error)));
    else entry?.resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
});
function send(method, params = {}) {
  return new Promise((resolve,reject) => {
    const id = ++sequence;
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function open(path, condition) {
  await send('Page.navigate', {url:base+path});
  for(let i=0;i<80;i++) {
    await new Promise(resolve=>setTimeout(resolve,100));
    try { if(await evaluate(condition)) return; } catch {}
  }
  throw new Error('Page did not initialize: '+path+' '+JSON.stringify(errors)+' '+await evaluate("JSON.stringify({hero:!!document.querySelector('.detail-hero'),contact:!!document.querySelector('main > .contact'),form:!!document.querySelector('.contact-form'),image:!!document.querySelector('.detail-hero > img'),ready:document.readyState})"));
}
try {
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await open('/index.html',"document.querySelectorAll('.machine-story .showroom-slide').length===4");
  assert.equal(await evaluate("document.querySelectorAll('.category-products .showroom-slide').length"),0);
  assert.equal(await evaluate("document.querySelectorAll('.machine-story [data-carousel-category]').length"),0);
  assert.equal(await evaluate("document.querySelectorAll('.machine-story[data-home-layer]').length"),4);
  assert.equal(await evaluate("[...document.querySelectorAll('.machine-story')].every(section=>getComputedStyle(section).position==='sticky')"),true);
  for(const category of catalog.categories) {
    await evaluate(`document.dispatchEvent(new CustomEvent('catalog:open',{detail:{category:${JSON.stringify(category[0])}}}))`);
    await evaluate("Promise.all([...document.querySelectorAll('.category-split-panel')].flatMap(p=>p.getAnimations().map(a=>a.finished))).then(()=>true)");
    const count=await evaluate("document.querySelectorAll('.category-products .showroom-slide').length");
    assert.equal(count,catalog.products.filter(p=>p.filter===category[0]).length,category[0]);
  }
  await evaluate("document.querySelector('.category-products .showroom-next').click()");
  assert.equal(await evaluate("document.querySelector('.category-products .showroom-step.active').dataset.carouselCategory"),'itx');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  for(const product of catalog.products) {
    const path=`/produto-${product.id}.html`;
    await open(path,`location.pathname===${JSON.stringify(path)} && typeof selected!=='undefined' && selected?.wooId===${product.wooId} && !!document.querySelector('main h1') && !!document.querySelector('.hero-quote-panel')`);
    assert.equal(await evaluate("document.querySelector('main h1').textContent"),product.model);
    assert.equal(await evaluate("document.querySelectorAll('.spec-table tbody tr').length"),product.specs.length,product.id);
    assert.equal(await evaluate("document.querySelector('#machine').selectedOptions[0].textContent.startsWith(selected.model)"),true,product.id);
    assert.equal(await evaluate("document.querySelectorAll('.imported-gallery img').length"),0,product.id);
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,product.id+' mobile overflow');
    for(const width of [320,360,768]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,product.id+' overflow at '+width);
      assert.equal(await evaluate("[...document.querySelectorAll('.lp-hero-figures strong,.detail-stats strong')].every(el=>parseFloat(getComputedStyle(el).fontSize)<=27 && el.scrollWidth<=el.clientWidth+1)"),true,product.id+' stat sizing at '+width);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:844,deviceScaleFactor:1,mobile:true});
    await evaluate("document.querySelector('.lp-hero a[href=\"#contato\"],.detail-hero a[href=\"#contato\"]').click()");
    assert.equal(await evaluate("document.querySelector('.hero-quote-panel').hidden"),false,product.id);
    assert.equal(await evaluate("document.querySelectorAll('.contact-form').length"),1,product.id+' single form');
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,product.id+' quote at 320px');
    assert.equal(await evaluate("document.querySelector('.hero-quote-panel #machine').selectedOptions[0].textContent.startsWith(selected.model)"),true,product.id);
    await evaluate("document.querySelector('.hero-quote-panel #name').value='Teste';document.querySelector('.hero-quote-panel').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    assert.equal(await evaluate("document.querySelector('main > .contact #name').value"),'Teste',product.id+' saved quote data');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await evaluate("document.querySelector('.lp-hero a[href=\"#contato\"],.detail-hero a[href=\"#contato\"]').click()");
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.has-hero-quote > img')).display"),'none',product.id+' hidden machine');
    assert.equal(await evaluate("document.querySelector('.hero-quote-panel').getBoundingClientRect().right<=innerWidth"),true,product.id+' desktop form width');
    await evaluate("document.querySelector('.hero-quote-panel').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: 33 pages, all specifications and image files, 4 product lines, deferred home rendering, quote selection and mobile width.');
} finally {
  await send('Page.close').catch(()=>{});
  socket.close();
}


