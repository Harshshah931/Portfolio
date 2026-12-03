'use strict';
const PortfolioSurface = (function(){
  const vertex = `
    attribute vec3 aKnot, nKnot;
    attribute vec2 uv;
    uniform vec2 viewport;
    uniform mediump float time;
    uniform float yaw, pitch;
    varying mediump vec3 vNormal, vPoint;
    varying mediump vec2 vUv;
    vec3 rotateSurface(vec3 p) {
      float ry=-.24+sin(time*.21)*.53+yaw, rx=-.15+cos(time*.19)*.19+pitch, rz=-.27+sin(time*.17)*.105;
      vec3 y=vec3(cos(ry)*p.x+sin(ry)*p.z,p.y,cos(ry)*p.z-sin(ry)*p.x);
      vec3 x=vec3(y.x,cos(rx)*y.y-sin(rx)*y.z,sin(rx)*y.y+cos(rx)*y.z);
      return vec3(cos(rz)*x.x-sin(rz)*x.y,sin(rz)*x.x+cos(rz)*x.y,x.z);
    }
    void main() {
      vec3 p=aKnot*(1.+.014*sin(18.8496*uv.x+time*.63));
      vPoint=rotateSurface(p);
      vNormal=rotateSurface(nKnot);
      vUv=uv;
      float depth=3.9-vPoint.z;
      float scale=min(viewport.x*.423,viewport.y*.442);
      gl_Position=vec4(vPoint.xy*scale*7.8/viewport+vec2(.02,.055)*depth,depth-2.,depth);
    }`;
  const fragment=`
    precision mediump float;
    varying mediump vec3 vNormal, vPoint;
    varying mediump vec2 vUv;
    uniform mediump float time;
    float lobe(float x){return exp(-x*x);}
    void main(){
      vec3 V=normalize(vec3(0.,0.,3.9)-vPoint);
      vec3 N=normalize(vNormal);
      if(dot(N,V)<0.)N=-N;
      vec3 R=reflect(-V,N);
      float rim=pow(1.-abs(dot(N,V)),2.25);
      float violet=.5+.5*sin(R.x*3.2-R.y*2.1+1.);
      vec3 metal=mix(vec3(.053,.09,.46),vec3(.34,.115,.60),violet);
      float light=clamp(.54+.48*dot(N,normalize(vec3(-.3,.65,1.))),.14,1.);
      float strip=lobe((R.y+.28*R.x-.34)/.23);
      float white=lobe((R.x-.38*R.y+.43)/.185)*smoothstep(-.50,.50,R.y+.22);
      float blue=lobe((R.x+.48*R.y-.55)/.35);
      float underside=lobe((R.y+.66)/.19);
      float ribs=.5+.5*cos(6.28318*(vUv.y*74.+.44*sin(vUv.x*12.566+.3)));
      float thread=smoothstep(.28,.96,ribs);
      vec3 c=metal*(.72+.46*light)+strip*vec3(.40,.38,.72)+white*vec3(.78,.74,.72)+blue*vec3(.07,.30,.85)+underside*vec3(.25,.11,.47);
      c*=.52+.53*thread;
      c+=rim*vec3(.46,.47,.75)+pow(thread,3.)*vec3(.04,.037,.075);
      float flow=.5+.5*cos(6.28318*(vUv.x*2.0)-time*.82+vUv.y*2.1);
      c+=pow(flow,15.)*thread*vec3(.07,.085,.125);
      gl_FragColor=vec4(min(c,vec3(1.)),1.);
    }`;
  function compile(gl,kind,source) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null}
    return shader;
  }
  function renderer(canvas,createModel) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power'});
    if(!gl)return null;
    const vert=compile(gl,gl.VERTEX_SHADER,vertex),frag=compile(gl,gl.FRAGMENT_SHADER,fragment);
    if(!vert||!frag)return null;
    const program=gl.createProgram();
    gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);gl.deleteShader(vert);gl.deleteShader(frag);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
    gl.useProgram(program);
    function attribute(name,data,size){
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      const slot=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,size,gl.FLOAT,false,0,0);
    }
    const model=createModel();
    attribute('aKnot',model.mesh,3);
    attribute('nKnot',model.normals,3);
    attribute('uv',model.uv,2);
    const ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW);
    const uni=Object.fromEntries(['time','yaw','pitch','viewport'].map(name=>[name,gl.getUniformLocation(program,name)]));
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return (width,height,scene)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uni.viewport,width,height);
      gl.uniform1f(uni.time,scene.time);gl.uniform1f(uni.yaw,scene.yaw);gl.uniform1f(uni.pitch,scene.pitch);
      gl.drawElements(gl.TRIANGLES,model.indices.length,gl.UNSIGNED_SHORT,0);
    };
  }
  return {renderer};
})();
