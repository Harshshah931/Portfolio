'use strict';
// Build the filament knot once. The renderer animates its surface and viewing angle.
const PortfolioField = (function(){
  const TAU = Math.PI * 2;
  const steps = 192;
  const strands = 56;
  const count = steps * strands;
  const pointIndex = (i,j) => (i % steps) * strands + (j % strands);

  function curve(t) {
    return [.31*(Math.sin(t)+2*Math.sin(2*t)),.31*(Math.cos(t)-2*Math.cos(2*t)),-.37*Math.sin(3*t)];
  }
  function normalize(x,y,z){
    const length = Math.hypot(x,y,z) || 1;
    return [x/length,y/length,z/length];
  }
  function createModel(){
    const mesh=new Float32Array(count*3);

    for(let i=0;i<steps;i++){
      const t=TAU*i/(steps-1);
      const [x,y,z]=curve(t);
      const a=curve(t-.001), b=curve(t+.001);
      const [tx,ty,tz]=normalize(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const [nx,ny]=normalize(ty,-tx,0);
      const bx=-tz*ny, by=tz*nx, bz=tx*ny-ty*nx;
      for(let j=0;j<strands;j++){
        const id=pointIndex(i,j),v=TAU*j/(strands-1);
        const phi=v+.48*Math.sin(t*2)+t;
        const r=.202+.029*Math.sin(t*3-.25)+.007*Math.sin(v*8+t*3);
        mesh.set([x+r*(nx*Math.cos(phi)+bx*Math.sin(phi)),y+r*(ny*Math.cos(phi)+by*Math.sin(phi)),z+r*bz*Math.sin(phi)],id*3);

      }
    }
    const uv=new Float32Array(count*2), indices=new Uint16Array((steps-1)*(strands-1)*6);
    let cursor=0;
    const normals=new Float32Array(mesh.length);
    for(let i=0;i<steps;i++)for(let j=0;j<strands;j++){
      const id=pointIndex(i,j),t0=3*pointIndex(Math.max(0,i-1),j),t1=3*pointIndex(Math.min(steps-1,i+1),j);
      const u0=3*pointIndex(i,Math.max(0,j-1)),u1=3*pointIndex(i,Math.min(strands-1,j+1));
      const ax=mesh[t1]-mesh[t0],ay=mesh[t1+1]-mesh[t0+1],az=mesh[t1+2]-mesh[t0+2];
      const bx=mesh[u1]-mesh[u0],by=mesh[u1+1]-mesh[u0+1],bz=mesh[u1+2]-mesh[u0+2];
      normals.set(normalize(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx),id*3);
    }
    for(let i=0;i<steps;i++)for(let j=0;j<strands;j++){
      const id=pointIndex(i,j);uv.set([i/(steps-1),j/(strands-1)],id*2);
      if(i<steps-1 && j<strands-1){indices.set([id,id+strands,id+1,id+1,id+strands,id+strands+1],cursor);cursor+=6}
    }
    return {mesh,normals,uv,indices};
  }
  return {createModel};
})();
