'use strict';
(function(){
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  function apply(){
    document.documentElement.dataset.motion=reduce.matches?'off':'on';
    window.dispatchEvent(new Event('portfolio:motion'));
  }
  apply();reduce.addEventListener?.('change',apply);
  const moving=()=>document.documentElement.dataset.motion==='on';
  const home=new URL('../',document.currentScript.src);
  function legacy(){
    const match=location.hash.match(/^#\/projects\/([a-z0-9-]+)\/?$/);
    if(!match || ![home.pathname,home.pathname+'index.html'].includes(location.pathname))return;
    const project=Array.from(document.querySelectorAll('[data-work]')).find(a=>a.dataset.work===match[1]);
    if(project)location.replace(project.href);
  }
  legacy();window.addEventListener('hashchange',legacy);
  const menu=document.querySelector('.mobile-nav');
  if(menu){
    const summary=menu.querySelector('summary');
    document.addEventListener('click',e=>{if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus()}});
  }
  const copy=document.querySelector('[data-copy]');
  if(copy){
    copy.hidden=false;
    copy.addEventListener('click',async()=>{
      const status=document.querySelector('.copy-status');
      try{await navigator.clipboard.writeText(copy.dataset.copy);status.textContent='Email address copied.'}
      catch{
        const email=document.querySelector('.contact-actions a');
        const range=document.createRange();range.selectNodeContents(email);
        const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
        status.textContent='Address selected. Use your device’s copy command.';
      }
    });
  }
  const bar=document.querySelector('.reading-progress');
  let scheduled=false;
  function progress(){
    const max=document.documentElement.scrollHeight-window.innerHeight;
    bar.style.transform=`scaleX(${max>0?Math.max(0,Math.min(1,window.scrollY/max)):0})`;scheduled=false;
  }
  function scrollChanged(){if(!scheduled){scheduled=true;requestAnimationFrame(progress)}}
  addEventListener('scroll',scrollChanged,{passive:true});addEventListener('resize',scrollChanged);progress();
  const reveal=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const e of entries){
        if(!e.isIntersecting)continue;
        observer.unobserve(e.target);
        if(moving())e.target.animate?.([{opacity:0,transform:'translateY(23px)'},{opacity:1,transform:'translateY(0)'}],{duration:660,easing:'cubic-bezier(.22,.72,.2,1)'});
      }
    },{threshold:.035});
    reveal.forEach(el=>observer.observe(el));
  }
  const list=document.querySelector('.work-list');
  if(list){
    const tabs=Array.from(list.querySelectorAll('[data-work]'));
    const panels=Array.from(document.querySelectorAll('[data-panel]'));
    list.setAttribute('role','tablist');
    const horizontal=matchMedia('(max-width: 760px)');
    function orientation(){list.setAttribute('aria-orientation',horizontal.matches?'horizontal':'vertical')}
    orientation();horizontal.addEventListener?.('change',orientation);
    function select(index,animate=false){
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;
        panels[i].hidden=i!==index;
      });
      if(animate&&moving())panels[index].animate?.([{opacity:.35,transform:'translateY(9px) scale(.991)'},{opacity:1,transform:'none'}],{duration:430,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
    tabs.forEach((tab,i)=>{
      tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panels[i].id);
      panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',tab.id);
      tab.addEventListener('click',e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault();if(tab.getAttribute('aria-selected')!=='true')select(i,true);
      });
      tab.addEventListener('keydown',e=>{
        const prev=horizontal.matches?'ArrowLeft':'ArrowUp',next=horizontal.matches?'ArrowRight':'ArrowDown';
        if(![prev,next,'Home','End',' '].includes(e.key))return;
        e.preventDefault();
        const target=e.key==='Home'?0:e.key==='End'?tabs.length-1:e.key===' '?i:(i+(e.key===next?1:-1)+tabs.length)%tabs.length;
        select(target,true);tabs[target].focus({preventScroll:true});
        tabs[target].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      });
    });
    select(0);
  }
  const gallery=document.querySelector('[data-gallery]');
  if(gallery){
    const frame=gallery.querySelector('.gallery-image'),img=frame.querySelector('img');
    const shots=Array.from(gallery.querySelectorAll('[data-shot]'));
    const items=shots.length?shots.map(a=>({src:a.href,caption:a.dataset.caption})):[{src:frame.href,caption:img.alt}];
    const caption=gallery.querySelector('figcaption [data-caption]'),count=gallery.querySelector('[data-count]');
    const dialog=gallery.querySelector('dialog'),large=dialog.querySelector('img'),largeCaption=dialog.querySelector('[data-view-caption]'),dialogCount=dialog.querySelector('[data-view-count]');
    const controls=gallery.querySelector('.gallery-controls');
    let current=Math.max(0,shots.findIndex(a=>a.hasAttribute('aria-current')));
    if(controls)controls.hidden=false;
    function select(index,animated=true){
      current=(index+items.length)%items.length;const row=items[current];
      frame.href=row.src;img.src=row.src;img.alt=row.caption;caption.textContent=row.caption;
      const position=`${current+1} / ${items.length}`;if(count)count.textContent=position;
      shots.forEach((a,i)=>i===current?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
      if(dialog.open){large.src=row.src;large.alt=row.caption;largeCaption.textContent=row.caption;dialogCount.textContent=position}
      if(animated&&moving())(dialog.open?large:img).animate?.([{opacity:.45,transform:'scale(.988)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
    }
    shots.forEach((a,i)=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;e.preventDefault();select(i)}));
    gallery.addEventListener('click',e=>{const step=e.target.closest('[data-step]');if(step)select(current+Number(step.dataset.step))});
    gallery.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();select(current+(e.key==='ArrowLeft'?-1:1))});
    frame.addEventListener('click',e=>{
      if(typeof dialog.showModal!=='function'||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
      e.preventDefault();dialog.showModal();select(current,false);dialog.querySelector('[data-close]').focus();
    });
    dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
    dialog.addEventListener('close',()=>frame.focus({preventScroll:true}));
  }
})();
