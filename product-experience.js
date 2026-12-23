// Show a synchronized copy in the hero; keep the original contact form in place.
(() => {
  const hero=document.querySelector('.lp-hero,.detail-hero');
  const original=document.querySelector('main > .contact .contact-form');
  if(!hero||!original)return;
  let visual=hero.querySelector('.lp-hero-machine');
  if(!visual){
    const image=hero.querySelector(':scope > img');
    if(!image)return;
    visual=document.createElement('div');visual.className='product-hero-visual';
    image.before(visual);visual.append(image);
  }
  const panel=document.createElement('div');
  panel.className='hero-quote-panel';panel.id='hero-quotation';panel.hidden=true;
  panel.setAttribute('role','region');panel.setAttribute('aria-label','Solicitar cotação');
  const copy=original.cloneNode(true);
  copy.querySelectorAll('[id]').forEach(element=>{element.id='hero-'+element.id;});
  copy.querySelectorAll('label[for]').forEach(label=>{label.htmlFor='hero-'+label.htmlFor;});
  panel.append(copy);visual.append(panel);
  function sync(source,target){
    [...source.elements].forEach(field=>{
      if(!field.name)return;
      const other=target.elements.namedItem(field.name);
      if(!other)return;
      if(field.type==='checkbox'||field.type==='radio')other.checked=field.checked;
      else other.value=field.value;
    });
  }
  ['input','change'].forEach(event=>{
    original.addEventListener(event,()=>sync(original,copy));
    copy.addEventListener(event,()=>sync(copy,original));
  });
  copy.addEventListener('submit',event=>{
    event.preventDefault();sync(copy,original);original.requestSubmit();
    const status=original.querySelector('.form-status');
    if(status&&copy.querySelector('.form-status'))copy.querySelector('.form-status').replaceChildren(...[...status.childNodes].map(node=>node.cloneNode(true)));
  });
  const triggers=[...hero.querySelectorAll('a[href="#contato"]')];
  let opener;
  function setOpen(open){
    panel.hidden=!open;visual.classList.toggle('has-hero-quote',open);
    hero.classList.toggle('quotation-open',open);
    triggers.forEach(link=>link.setAttribute('aria-expanded',String(open)));
    if(open){
      sync(original,copy);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:400,easing:'ease-out'});
      copy.querySelector('input')?.focus({preventScroll:true});
    }else opener?.focus({preventScroll:true});
  }
  triggers.forEach(link=>{
    link.setAttribute('aria-controls',panel.id);link.setAttribute('aria-expanded','false');
    link.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();opener=link;setOpen(panel.hidden);
    });
  });
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);}});
})();
(() => {
  if(!document.body.classList.contains('product-premium'))return;
  const {product,features}=window.productLandingData;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tabs=[...document.querySelectorAll('[data-feature]')];
  function select(button){
    tabs.forEach(tab=>{tab.setAttribute('aria-selected',String(tab===button));tab.tabIndex=tab===button?0:-1;});
    const feature=features[button.dataset.feature],panel=document.querySelector('#lp-feature-content');
    panel.setAttribute('aria-labelledby',button.id);
    panel.querySelector('span').textContent=feature.eyebrow;panel.querySelector('h3').textContent=feature.title;panel.querySelector('p').textContent=feature.text;
    document.querySelector('.lp-tech-visual').dataset.mode=button.dataset.feature;
    if(window.gsap&&!reduced.matches)gsap.fromTo(panel,{y:12,opacity:0},{y:0,opacity:1,duration:.4});
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>select(tab));
    tab.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
      select(tabs[next]);tabs[next].focus();
    });
  });
  const imageDialog=document.querySelector('.lp-image-dialog');
  document.addEventListener('click',event=>{
    const button=event.target.closest('.lp-image-expand,.lp-gallery-expand');
    if(!button)return;
    const source=button.closest('.lp-gallery-card')?.querySelector('img')||button.querySelector('img');
    if(source){
      const image=imageDialog.querySelector('img');
      image.src=source.src;
      image.srcset=source.srcset;
      image.alt=source.alt;
    }
    imageDialog.showModal();
  });
  imageDialog.querySelector('button').addEventListener('click',()=>imageDialog.close());
  imageDialog.addEventListener('click',event=>{if(event.target===imageDialog)imageDialog.close();});
  document.querySelector('.lp-export').addEventListener('click',()=>{
    const csv='\uFEFF'+[['Especificação',product.model],...product.specs].map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const link=document.createElement('a');link.href=url;link.download=`InterCNC-${product.model}-ficha-tecnica.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const video=document.querySelector('.lp-film video');let visible=false;
  const updateVideo=()=>{if(visible&&!reduced.matches)video.play().catch(()=>{});else video.pause();};
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;updateVideo();},{threshold:.1}).observe(video);
  reduced.addEventListener('change',updateVideo);
  const track=document.querySelector('.lp-gallery-track');
  const cards=[...track.querySelectorAll('.lp-gallery-card')];
  const dots=[...document.querySelectorAll('[data-gallery-to]')];
  const cloneCard=card=>{
    const clone=card.cloneNode(true);
    clone.dataset.galleryClone='true';
    clone.setAttribute('aria-hidden','true');
    clone.querySelector('button').tabIndex=-1;
    return clone;
  };
  track.prepend(...cards.slice(-2).map(cloneCard));
  track.append(...cards.slice(0,2).map(cloneCard));
  const slides=[...track.children];
  const first=2;
  let galleryIndex=0, physicalIndex=first, drag=null, scrollTimer;
  function centerCard(index,behavior='instant'){
    const card=slides[index];
    track.scrollTo({left:card.offsetLeft-(track.clientWidth-card.offsetWidth)/2,behavior});
  }
  function updateGallery(){
    const center=track.scrollLeft+track.clientWidth/2;
    physicalIndex=slides.reduce((best,card,i)=>Math.abs(card.offsetLeft+card.offsetWidth/2-center)<Math.abs(slides[best].offsetLeft+slides[best].offsetWidth/2-center)?i:best,0);
    galleryIndex=Number(slides[physicalIndex].dataset.gallerySlide);
    dots.forEach((dot,i)=>{dot.classList.toggle('active',i===galleryIndex);dot.setAttribute('aria-current',String(i===galleryIndex));});
    document.querySelector('.lp-gallery-count').textContent=`0${galleryIndex+1} / 03`;
  }
  function settleGallery(){
    if(drag)return;
    updateGallery();
    if(physicalIndex<first||physicalIndex>=first+cards.length){
      physicalIndex=first+galleryIndex;
      centerCard(physicalIndex);
    }
  }
  function galleryStep(direction){
    settleGallery();
    centerCard(physicalIndex+direction,reduced.matches?'instant':'smooth');
  }
  document.querySelector('.lp-gallery-prev').addEventListener('click',()=>galleryStep(-1));
  document.querySelector('.lp-gallery-next').addEventListener('click',()=>galleryStep(1));
  dots.forEach(dot=>dot.addEventListener('click',()=>centerCard(first+Number(dot.dataset.galleryTo),reduced.matches?'instant':'smooth')));
  track.addEventListener('scroll',()=>{
    updateGallery();
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(settleGallery,160);
  },{passive:true});
  track.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();galleryStep(event.key==='ArrowRight'?1:-1);}});
  track.addEventListener('pointerdown',event=>{if(event.pointerType!=='mouse'||event.target.closest('button'))return;drag={x:event.clientX,left:track.scrollLeft};track.setPointerCapture(event.pointerId);track.classList.add('is-dragging');});
  track.addEventListener('pointermove',event=>{if(drag)track.scrollLeft=drag.left-(event.clientX-drag.x);});
  const stopDrag=()=>{drag=null;track.classList.remove('is-dragging');clearTimeout(scrollTimer);scrollTimer=setTimeout(settleGallery,160);};
  track.addEventListener('pointerup',stopDrag);track.addEventListener('pointercancel',stopDrag);
  addEventListener('resize',()=>centerCard(first+galleryIndex));
  centerCard(first+(matchMedia("(min-width: 761px)").matches?1:0));updateGallery();
  const gallerySection=track.closest('.lp-gallery');
  let galleryVisible=false;
  new IntersectionObserver(([entry])=>{galleryVisible=entry.isIntersecting;},{threshold:.25}).observe(track);
  setInterval(()=>{
    if(galleryVisible&&!document.hidden&&!reduced.matches&&!drag&&!gallerySection.matches(':hover,:focus-within')&&!imageDialog.open)galleryStep(1);
  },5000);
  if(window.gsap&&!reduced.matches){
    gsap.from('.lp-hero-copy>*',{opacity:0,y:30,stagger:.1,duration:.8,ease:'power3.out'});
    gsap.from('.lp-hero-machine',{opacity:0,x:70,duration:1.2,ease:'power3.out'});
    const reveals=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){gsap.fromTo(entry.target,{y:35,opacity:0},{y:0,opacity:1,duration:.8,ease:'power2.out'});reveals.unobserve(entry.target);}}),{threshold:.12});
    document.querySelectorAll('.lp-intro-content,.lp-tech-copy,.lp-capacity>div:first-child,.lp-spec-heading,.lp-gallery-heading,.lp-workspace,.lp-solution-features-heading,.lp-resource-list>div,.lp-spec-highlights>div,.lp-quote-form-heading').forEach(el=>reveals.observe(el));
    document.querySelectorAll('.lp-spec-group').forEach(group=>group.addEventListener('toggle',()=>{
      if(group.open&&!reduced.matches)gsap.fromTo(group.querySelector('table'),{opacity:0,y:8},{opacity:1,y:0,duration:.3,clearProps:'transform,opacity'});
    }));
    if(window.ScrollTrigger){gsap.registerPlugin(ScrollTrigger);gsap.to('.lp-film video',{yPercent:10,ease:'none',scrollTrigger:{trigger:'.lp-film',start:'top bottom',end:'bottom top',scrub:true}});}
  }
  window.lucide?.createIcons();
})();
