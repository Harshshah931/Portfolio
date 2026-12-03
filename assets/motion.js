'use strict';
(function(){
  const stage=document.querySelector('.sculpture-stage');
  if(!stage)return;
  const canvas=stage.querySelector('canvas');
  const video=stage.querySelector('video');
  let render=null, visible=true, frame=0, last=0, width=0, height=0;
  let time=1.1, targetYaw=0, targetPitch=0, yaw=0, pitch=0, dragYaw=0, dragPitch=0;
  let drag=null;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const enabled=()=>document.documentElement.dataset.motion==='on';
  const active=()=>visible && !document.hidden && enabled();
  function measure(){
    const bounds=stage.getBoundingClientRect();
    width=bounds.width;height=bounds.height;
    const dpr=Math.min(1.75,window.devicePixelRatio||1);
    if(width&&height){
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      if(render) render(width,height,{time,yaw,pitch});
    }
  }
  function draw(now){
    frame=0;
    if(!active()||!render)return;
    const dt=last?Math.min(.046,(now-last)/1000):0;
    last=now;time+=dt;
    yaw+=(targetYaw-yaw)*(1-Math.exp(-dt*6.5));
    pitch+=(targetPitch-pitch)*(1-Math.exp(-dt*6.5));
    render(width,height,{time,yaw,pitch});
    frame=requestAnimationFrame(draw);
  }
  function updateVideo(){
    if(!active()){
      video.pause();
      return;
    }
    if(!video.hasAttribute('src'))video.src=video.dataset.src;
    video.play()?.then(()=>{
      if(active()&&!render)stage.classList.add('loop-ready');
    }).catch(()=>{
      if(video.paused)stage.classList.remove('loop-ready');
    });
  }
  function syncMotion(){
    if(render){
      if(active()){
        if(!frame)frame=requestAnimationFrame(draw);
      }else{
        cancelAnimationFrame(frame);
        frame=0;last=0;
      }
    }else{
      updateVideo();
    }
  }
  function pointerTilt(){
    if(render){if(!active()&&width){yaw=targetYaw;pitch=targetPitch;render(width,height,{time,yaw,pitch})}}
    else{
      stage.style.setProperty('--turn-x',clamp(targetPitch*15,-15,15)+'deg');
      stage.style.setProperty('--turn-y',clamp(targetYaw*14,-28,28)+'deg');
    }
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||!enabled())return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:dragYaw,pitch:dragPitch};
    stage.classList.add('dragging');
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!enabled())return;
    if(drag&&drag.id===e.pointerId){
      dragYaw=drag.yaw+(e.clientX-drag.x)/Math.max(1,width)*4.4;
      dragPitch=clamp(drag.pitch+(e.clientY-drag.y)/Math.max(1,height)*1.1,-.8,.8);
      targetYaw=dragYaw;targetPitch=dragPitch;
    }else if(e.pointerType!=='touch'){
      const r=stage.getBoundingClientRect();targetYaw=dragYaw+((e.clientX-r.left)/width-.5)*.55;
      targetPitch=dragPitch+((e.clientY-r.top)/height-.5)*.32;
    }
    pointerTilt();
  });
  function release(){drag=null;stage.classList.remove('dragging')}
  stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('lostpointercapture',release);
  stage.addEventListener('pointerleave',()=>{if(!drag){targetYaw=dragYaw;targetPitch=dragPitch;pointerTilt()}});
  stage.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'){dragYaw=0;dragPitch=0}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')dragYaw+=(e.key==='ArrowRight'?1:-1)*.29;
    else dragPitch=clamp(dragPitch+(e.key==='ArrowDown'?1:-1)*.17,-.8,.8);
    targetYaw=dragYaw;targetPitch=dragPitch;pointerTilt();
  });
  function fallback(){
    render=null;stage.classList.remove('gpu-ready');
    syncMotion();
  }
  video.addEventListener('error',()=>stage.classList.remove('loop-ready'));
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true});
  try{render=PortfolioSurface.renderer(canvas,PortfolioField.createModel)}catch{render=null}
  if(render)stage.classList.add('gpu-ready');
  measure();
  if('ResizeObserver'in window)new ResizeObserver(measure).observe(stage);else window.addEventListener('resize',measure);
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;syncMotion()},{rootMargin:'50px'}).observe(stage);
  document.addEventListener('visibilitychange',syncMotion);
  window.addEventListener('portfolio:motion',syncMotion);
  syncMotion();
})();
