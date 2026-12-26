(() => {
  const scene = document.querySelector('.category-scene');
  if (!scene) return;
  const descriptions={itmc:'Centros de usinagem CNC para sua produ\u00e7\u00e3o.',itb:'Tornos CNC de barramento paralelo.',itbt:'Tornos CNC de barramento inclinado.',itx:'Tornos CNC da linha ITX.'};
  const labels = Object.fromEntries(categories.slice(0,4).map(c=>[c[0],c[1]]));
  scene.innerHTML = `<video class="category-scene-video" autoplay muted loop playsinline preload="none" poster="assets/category-poster.jpg" aria-hidden="true"><source data-src="assets/categorias-usinagem.mp4" type="video/mp4"><source data-src="assets/categorias-usinagem.webm" type="video/webm"></video><div class="category-scene-preview" aria-hidden="true">${categories.slice(0,4).map(c=>`<img loading="lazy" class="category-scene-photo" data-preview="${c[0]}" src="assets/${c[2]}" ${assetImageSources(c[2])} sizes="(max-width: 760px) 90vw, 55vw" decoding="async" alt="">`).join('')}</div><div class="category-scene-shade" aria-hidden="true"></div><div class="category-scene-heading"><div class="eyebrow">Quatro linhas para evoluir</div><h2 id="category-scene-title">Qual é o seu próximo <em>desafio?</em></h2><p>Encontre a tecnologia que acompanha a sua ambição.</p></div><div class="category-scene-rail">${categories.slice(0,4).map((c,i)=>`<a class="category-lane" href="#produtos-categoria" data-showroom-category="${c[0]}"><span class="category-lane-number">0${i+1} / INTERCNC</span><div class="category-lane-content"><span class="category-lane-line" aria-hidden="true"></span><h3>${labels[c[0]]}</h3><p>${descriptions[c[0]] || c[3]}</p><span class="category-lane-cta">Explorar categoria <i data-lucide="arrow-up-right"></i></span></div></a>`).join('')}</div><span class="category-scene-hint">QUATRO LINHAS. INFINITAS POSSIBILIDADES.</span>`;
  window.lucide?.createIcons();
  scene.querySelectorAll('[data-showroom-category]').forEach(link=>link.addEventListener('click',event=>{
    event.preventDefault();
    document.dispatchEvent(new CustomEvent('catalog:open',{detail:{category:link.dataset.showroomCategory,opener:link}}));
  }));
  const lanes=[...scene.querySelectorAll('[data-showroom-category]')];
  const rail=scene.querySelector('.category-scene-rail');
  rail.setAttribute('aria-label','Linhas de máquinas');
  let drag=null,suppressClick=false;
  rail.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0||!matchMedia('(max-width: 1000px)').matches)return;
    drag={id:event.pointerId,x:event.clientX,left:rail.scrollLeft,moved:false};
    suppressClick=false;
  });
  rail.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const delta=event.clientX-drag.x;
    if(!drag.moved&&Math.abs(delta)>6){
      drag.moved=true;rail.setPointerCapture(event.pointerId);
      rail.style.scrollSnapType='none';rail.style.userSelect='none';rail.style.cursor='grabbing';
    }
    if(drag.moved){event.preventDefault();rail.scrollLeft=drag.left-delta;}
  });
  const endDrag=()=>{
    if(!drag)return;
    const moved=drag.moved;
    if(rail.hasPointerCapture(drag.id))rail.releasePointerCapture(drag.id);
    drag=null;
    rail.style.scrollSnapType='';rail.style.userSelect='';rail.style.cursor='';
    if(moved){suppressClick=true;setTimeout(()=>{suppressClick=false;},0);}
  };
  rail.addEventListener('pointerup',endDrag);
  rail.addEventListener('pointercancel',endDrag);
  rail.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)endDrag();});
  rail.addEventListener('dragstart',event=>event.preventDefault());
  rail.addEventListener('click',event=>{
    if(suppressClick){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  const controls=document.createElement('div');
  controls.className='category-mobile-controls';
  controls.innerHTML='<button type="button" aria-label="Linha anterior">←</button><span aria-live="polite">01 / '+String(lanes.length).padStart(2,'0')+'</span><button type="button" aria-label="Próxima linha">→</button>';
  scene.append(controls);
  let current=0;
  controls.querySelectorAll('button').forEach((button,index)=>button.addEventListener('click',()=>{
    const next=Math.max(0,Math.min(lanes.length-1,current+(index?1:-1)));
    rail.scrollTo({left:lanes[next].offsetLeft-lanes[0].offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }));
  rail.addEventListener('scroll',()=>{
    current=lanes.reduce((best,lane,index)=>Math.abs(lane.offsetLeft-lanes[0].offsetLeft-rail.scrollLeft)<Math.abs(lanes[best].offsetLeft-lanes[0].offsetLeft-rail.scrollLeft)?index:best,0);
    controls.querySelector('span').textContent=String(current+1).padStart(2,'0')+' / '+String(lanes.length).padStart(2,'0');
  },{passive:true});
  const preview=category=>{
    scene.classList.toggle('has-category-preview',!!category);
    scene.querySelectorAll('[data-preview]').forEach(image=>image.classList.toggle('is-active',image.dataset.preview===category));
  };
  const hover=matchMedia('(hover:hover)');
  lanes.forEach(link=>{
    link.addEventListener('pointerenter',()=>{if(hover.matches)preview(link.dataset.showroomCategory);});
    link.addEventListener('focus',()=>preview(link.dataset.showroomCategory));
  });
  scene.addEventListener('pointerleave',()=>preview(null));
  scene.addEventListener('focusout',()=>{requestAnimationFrame(()=>{if(!scene.contains(document.activeElement))preview(null);});});
  const video=scene.querySelector('video');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false;
  const update=()=>{if(visible&&!reduced.matches)video.play().catch(()=>{});else video.pause();};
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update();},{threshold:.05});
  observer.observe(scene);
  reduced.addEventListener('change',update);
})();
