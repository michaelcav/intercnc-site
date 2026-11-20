(() => {
  const categorySections=[...document.querySelectorAll('.machine-story')];
  const categorySection=categorySections[0];
  let homeCategory=categories[0][0];
  if(!categorySection)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const dialog=document.createElement('dialog');
  dialog.className='category-product-page';
  dialog.setAttribute('aria-label','Produtos da categoria');
  document.body.append(dialog);
  let productSection,productCarousel,opener,savedOverflow,transitioning=false,ownsHistory=false;
  function ensureProducts(){
    if(productSection)return;
    productSection=document.createElement('section');
    productSection.className='category-products';
    productSection.id='produtos-categoria';
    dialog.append(productSection);
    productCarousel=carousel(productSection,'Modelos da categoria');
    addCategories(productSection,category=>select(category));
  }
  function closeProducts(fromHistory=false){
    if(!dialog.open)return;
    dialog.querySelectorAll('.category-split-panel').forEach(panel=>{panel.getAnimations().forEach(animation=>animation.cancel());panel.remove();});
    transitioning=false;
    if(ownsHistory&&!fromHistory){history.back();return;}
    dialog.close();document.body.style.overflow=savedOverflow||'';
    ownsHistory=false;
    opener?.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeProducts();});
  addEventListener('popstate',()=>{if(dialog.open)closeProducts(true);});
  function splitScreen(){
    if(reduced.matches)return;
    transitioning=true;
    const source=(categorySections.find(section=>section.dataset.homeCategory===homeCategory)||categorySection).querySelector('.showroom');
    const panels=['left','right'].map(side=>{
      const panel=document.createElement('div');
      panel.className=`category-split-panel category-split-${side}`;
      panel.setAttribute('aria-hidden','true');panel.inert=true;
      const copy=source.cloneNode(true);
      copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      panel.append(copy);dialog.append(panel);
      return panel;
    });
    const animations=panels.map((panel,i)=>panel.animate([{transform:'translateX(0)'},{transform:`translateX(${i?100:-100}%)`}],{duration:1000,easing:'cubic-bezier(.76,0,.24,1)',fill:'forwards'}));
    Promise.all(animations.map(animation=>animation.finished)).catch(()=>{}).finally(()=>{
      panels.forEach(panel=>panel.remove());transitioning=false;
    });
  }
  const count=n=>String(n).padStart(2,'0');
  const descriptions={itmc:'Centros de usinagem CNC para fresar, furar e dar forma às suas peças. Diferentes capacidades de trabalho para acompanhar os desafios da sua produção.',itb:'Tornos CNC de barramento paralelo para usinagem de eixos e peças de diferentes comprimentos. Versatilidade para atender às necessidades de cada projeto.',itbt:'Tornos CNC de barramento inclinado que combinam precisão e agilidade na produção de peças. Recursos de fixação e troca de ferramentas conforme o modelo.',itx:'Uma nova linha para ampliar as possibilidades da sua produção. Em breve, conheça os modelos, suas aplicações e configurações disponíveis.'};
  const image=(file,label)=>`<div class="showroom-machine"><div class="showroom-platform" aria-hidden="true"></div><img src="assets/${file}" ${assetImageSources(file)} sizes="(max-width: 760px) 88vw, 50vw" alt="${label}" width="1000" height="1000" loading="lazy" decoding="async"></div>`;
  function carousel(section,label){
    section.innerHTML=`<div class="showroom"><div class="showroom-grid" aria-hidden="true"></div><div class="showroom-orbit" aria-hidden="true"></div><div class="showroom-top"><span class="eyebrow">${label}</span><span class="showroom-edition">INTERCNC / COLLECTION</span></div><div class="showroom-slides" aria-live="polite"></div><div class="showroom-bottom"><div class="showroom-context"></div><div class="showroom-navigation"><button type="button" class="showroom-prev" aria-label="Anterior"><i data-lucide="arrow-left"></i></button><span class="showroom-count"></span><button type="button" class="showroom-next" aria-label="Próximo"><i data-lucide="arrow-right"></i></button></div></div></div>`;
    let index=0,slides=[];
    function show(next){
      index=(next+slides.length)%slides.length;
      slides.forEach((slide,i)=>{slide.inert=i!==index;slide.setAttribute('aria-hidden',String(i!==index));slide.classList.toggle('is-active',i===index);});
      section.querySelector('.showroom-count').textContent=`${count(index+1)} / ${count(slides.length)}`;
    }
    section.querySelector('.showroom-prev').addEventListener('click',()=>show(index-1));
    section.querySelector('.showroom-next').addEventListener('click',()=>show(index+1));
    const surface=section.querySelector('.showroom-slides');
    surface.style.touchAction='pan-y pinch-zoom';
    let swipe=null,blockClick=false;
    surface.addEventListener('pointerdown',event=>{
      if(event.button!==0||event.target.closest('button,input,select,textarea'))return;
      swipe={id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false};
      blockClick=false;
    });
    surface.addEventListener('pointermove',event=>{
      if(!swipe||event.pointerId!==swipe.id)return;
      const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y;
      if(!swipe.dragging&&Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){swipe=null;return;}
      if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)){
        swipe.dragging=true;surface.setPointerCapture(event.pointerId);
        surface.style.cursor='grabbing';event.preventDefault();
      }
    });
    surface.addEventListener('pointerup',event=>{
      if(!swipe||event.pointerId!==swipe.id)return;
      const dx=event.clientX-swipe.x;
      if(swipe.dragging){
        blockClick=true;
        if(Math.abs(dx)>40&&slides.length>1)show(index+(dx<0?1:-1));
        setTimeout(()=>{blockClick=false;},0);
      }
      swipe=null;surface.style.cursor='';
      if(surface.hasPointerCapture(event.pointerId))surface.releasePointerCapture(event.pointerId);
    });
    surface.addEventListener('pointercancel',()=>{swipe=null;surface.style.cursor='';});
    surface.addEventListener('pointerleave',()=>{if(swipe&&!swipe.dragging)swipe=null;});
    surface.addEventListener('dragstart',event=>event.preventDefault());
    surface.addEventListener('click',event=>{
      if(blockClick){event.preventDefault();event.stopImmediatePropagation();}
    },true);
    section.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();show(index+(event.key==='ArrowRight'?1:-1));
    });
    return {show,render(markup){section.querySelector('.showroom-slides').innerHTML=markup;slides=[...section.querySelectorAll('.showroom-slide')];show(0);section.querySelectorAll('.showroom-navigation button').forEach(button=>button.disabled=slides.length<2);window.lucide?.createIcons();}};
  }
  function addCategories(section,onSelect){
    const rail=document.createElement('div');rail.className='showroom-steps';
    rail.setAttribute('role','group');rail.setAttribute('aria-label','Categorias de m\u00e1quinas');
    rail.innerHTML=categories.map((c,i)=>`<button type="button" class="showroom-step" data-carousel-category="${c[0]}" aria-pressed="false"><span>${count(i+1)}</span><span>${c[1]}</span></button>`).join('');
    section.querySelector('.showroom-context').replaceWith(rail);
    rail.addEventListener('click',event=>{const button=event.target.closest('[data-carousel-category]');if(button)onSelect(button.dataset.carouselCategory);});
  }
  categorySections.forEach((section,i)=>{
    const c=categories[i];
    const next=categorySections[i+1]?.id||'produtos';
    section.innerHTML=`<div class="showroom"><div class="showroom-grid" aria-hidden="true"></div><div class="showroom-orbit" aria-hidden="true"></div><div class="showroom-top"><span class="eyebrow">${c[1]}</span><span class="showroom-edition">INTERCNC / COLLECTION</span></div><article class="showroom-slide is-active"><span class="showroom-watermark" aria-hidden="true">INTERCNC</span><div class="showroom-copy"><span class="showroom-category">${count(i+1)} / ${count(categories.length)} LINHAS</span><h2>${c[1]}</h2><p>${descriptions[c[0]]}</p><a class="showroom-cta" href="#produtos-categoria" data-open-category="${c[0]}"><span>Conhecer mais</span><span class="showroom-cta-icon"><i data-lucide="arrow-up-right"></i></span></a></div>${image(c[2],c[1])}</article><div class="category-chapter-bottom"><span>${count(i+1)} / ${count(categories.length)}</span><a href="#${next}"><span>Continue explorando</span><i data-lucide="arrow-down"></i></a></div></div>`;
    section.addEventListener('click',event=>{
      const link=event.target.closest('[data-open-category]');
      if(!link||event.ctrlKey||event.metaKey||event.shiftKey)return;
      event.preventDefault();select(link.dataset.openCategory);
    });
  });
  window.lucide?.createIcons();
  function select(category){
    if(transitioning)return;
    const group=categories.find(c=>c[0]===category);if(!group)return;
    homeCategory=category;
    ensureProducts();
    const items=products.filter(p=>p.filter===category);
    productSection.dataset.category=category;
    productSection.querySelector('.showroom-top .eyebrow').textContent=group[1];
    let back=productSection.querySelector('.category-products-back');
    if(!back){
      back=document.createElement('button');back.type='button';back.className='category-products-back';back.innerHTML='<i data-lucide="corner-up-left" aria-hidden="true"></i><span>Voltar</span>';
      productSection.querySelector('.showroom-top').append(back);
      back.addEventListener('click',()=>closeProducts());
    }
    productCarousel.render(items.length?items.map(p=>`<article class="showroom-slide"><span class="showroom-watermark" aria-hidden="true">${p.model}</span><div class="showroom-copy"><span class="showroom-category">${p.category}</span><h2>${p.model}</h2><h3>${p.headline}</h3><p>${p.description}</p><a class="showroom-cta" href="${productHref(p)}"><span>Conhecer produto</span><span class="showroom-cta-icon"><i data-lucide="arrow-up-right"></i></span></a></div>${image(p.image,p.model)}<div class="showroom-specs">${p.stats.map(s=>`<div><strong>${s[0]}</strong><span>${s[1]}</span></div>`).join('')}</div></article>`).join(''):`<article class="showroom-slide"><div class="showroom-copy"><span class="showroom-category">${group[1]}</span><h2>Modelos sob consulta.</h2><p>Converse com nossa equipe para conhecer as configurações disponíveis nesta categoria.</p><a class="showroom-cta" href="https://wa.me/5519999410294" target="_blank" rel="noopener"><span>Consultar modelos</span><span class="showroom-cta-icon"><i data-lucide="arrow-up-right"></i></span></a></div>${image(group[2],group[1])}</article>`);
    productSection.querySelectorAll('[data-carousel-category]').forEach(button=>{
      const active=button.dataset.carouselCategory===category;
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    });
    if(!dialog.open){
      opener=document.activeElement;
      document.dispatchEvent(new Event('navigation:close'));
      window.homeCancelScroll?.();
      savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
      dialog.showModal();
      history.pushState({categoryProducts:true},'',`#categoria-${category}`);ownsHistory=true;
      splitScreen();
      productSection.querySelector('.category-products-back').focus({preventScroll:true});
    }else if(ownsHistory)history.replaceState({categoryProducts:true},'',`#categoria-${category}`);
  }

  document.addEventListener('showroom:category',event=>select(event.detail?.category,true));
  document.addEventListener('catalog:open',event=>{if(categories.some(c=>c[0]===event.detail?.category))select(event.detail.category,true);});
})();
