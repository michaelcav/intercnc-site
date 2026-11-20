// Encode local catalog images using Chromium's WebP encoder; preserve originals.
const fs=require('node:fs');
const path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const helper=fs.readFileSync('qa-carousel.cjs','utf8').split('(async()=>{')[0];
const task=`
(async()=>{
 const target=await call('Target.createTarget',{url:'about:blank'},null);
 session=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true},null)).sessionId;
 await call('Page.enable');await call('Page.navigate',{url:'http://127.0.0.1:8080/'});
 await sleep(500);
 const catalog=JSON.parse(fs.readFileSync('data/catalog.json','utf8'));
 const sources=[...new Set([...catalog.products.flatMap(p=>[p.image,...p.gallery]),...catalog.categories.map(c=>c[2])])].filter(p=>/\\.(png|jpe?g|webp)$/i.test(p));
 fs.mkdirSync('assets/optimized',{recursive:true});
 const mapping={};let before=0,after=0;
 for(const source of sources){
  const stem=source.replace(/\\.[^.]+$/,'').replaceAll('/','-');
  mapping[source]='optimized/'+stem+'.webp';
  before+=fs.statSync('assets/'+source).size;
  for(const width of [480,800,1280]){
   const data=await evaluate('(async()=>{const image=new Image();image.src='+JSON.stringify('assets/'+source)+';await image.decode();const canvas=document.createElement("canvas");const scale=Math.min(1,'+width+'/image.naturalWidth);canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/webp",0.84).split(",")[1]})()');
   const file='assets/optimized/'+stem+(width===1280?'':'-'+width)+'.webp';
   const buffer=Buffer.from(data,'base64');fs.writeFileSync(file,buffer);if(width===1280)after+=buffer.length;
  }
 }
 for(const p of catalog.products){p.image=mapping[p.image]||p.image;p.gallery=p.gallery.map(file=>mapping[file]||file);}
 catalog.categories.forEach(c=>{c[2]=mapping[c[2]]||c[2];});
 fs.writeFileSync('data/catalog.json',JSON.stringify(catalog,null,2)+'\\n');
 fs.writeFileSync('catalog-data.js','// Generated catalog with optimized responsive images.\\nconst products = '+JSON.stringify(catalog.products,null,2)+';\\nconst categories = '+JSON.stringify(catalog.categories)+';\\n');
 console.log(JSON.stringify({images:sources.length,originalBytes:before,webpBytes:after,reduction:Math.round((1-after/before)*100)+'%'}));
})().then(()=>call('Browser.close',{},null)).catch(async error=>{console.error(error);process.exitCode=1;await call('Browser.close',{},null);});
setTimeout(()=>{browser.kill();process.exit(1)},180000).unref();
`;
// Run the shared CDP harness in this module's scope.
eval(helper.replace('__dirname','process.cwd()')+task);
