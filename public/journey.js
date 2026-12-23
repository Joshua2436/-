import {miniature} from './miniature.js';
import {illuminateRoom} from './room-light.js';
import {flight} from './flight.js';
import {cutting} from './pass.js';
import {river} from './river.js';
import {steam} from './steam.js';
import {buildViaduct,line,locationAt,SPEED} from './viaduct.js';
import {createRailLight} from './rail-light.js';
import { optics } from './optics.js';
import { buildExpress } from './express.js';
import { buildVillage } from './village.js';
import { furnish } from './attic.js';
import * as T from './three.js';

// World units are metres. The train runs along +X, the open window faces -Z.
export function build(canvas, palette, firPoints, entryCanvas, rotation=0) {
  const renderer = new T.WebGLRenderer({ canvas, antialias:false, alpha:false, powerPreference:'high-performance' });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(49, 1, .025, 260);
  scene.fog = new T.FogExp2(0x203b62, .0155);
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos;
  const clamp = t => Math.max(0,Math.min(1,t));
  const ease = t => (t=clamp(t), t*t*(3-2*t));
  const mix = (a,b,k) => a+(b-a)*k;
  let seed = 202612;
  function rand() { return (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296; }
  function group(parent=scene,x=0,y=0,z=0) {
    const g=new T.Group(); g.position.set(x,y,z);parent.add(g);return g;
  }
  const room=group(scene,0,9.2,34), village=group(), globe=group(), train=group();
  const ambient=new T.HemisphereLight(0xa1c8ff,0x947094,.86);
  const moonlight=new T.DirectionalLight(0xc6daff,1.54);
  moonlight.position.set(-30,56,18);
  const lamp=new T.PointLight(0xffae4b,3.4,5,1.7);
  lamp.position.set(-.87,9.96,34.45);
  scene.add(ambient,moonlight,lamp);
  const matte=new T.MeshLambertMaterial(), lit=new T.MeshBasicMaterial();
  const brass=new T.MeshPhongMaterial({color:0xe8b367,specular:0xffdc8b,shininess:32});
  const glassBlue=0x1a3148, dark=0x232539, timber=0x65392e, wine=0xbb2130;
  const white=0xe9f5ff, gold=0xffc362, yellow=0xffe4a2, fir=0x0e3943;
  const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(1,12,9);
  const cone=new T.ConeGeometry(1,1,9), cyl=new T.CylinderGeometry(1,1,1,16);
  const batches=new Map(), tmp=new T.Object3D(), color=new T.Color();
  function mesh(parent,geo,mat,x=0,y=0,z=0) {
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  // Batch static pieces with shared materials. Each batch moves as one rigid object.
  function part(parent,geo,x,y,z,w,h,d,tint,mat=matte,rx=0,ry=0,rz=0) {
    const id=parent.id+':'+geo.id+':'+mat.id;
    if(!batches.has(id))batches.set(id,{parent,geo,mat,matrices:[],colors:[]});
    const batch=batches.get(id);
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();
    batch.matrices.push(tmp.matrix.clone());batch.colors.push(color.set(tint).clone());
  }
  function box(p,x,y,z,w,h,d,c,m,rz=0,rx=0,ry=0){part(p,cube,x,y,z,w,h,d,c,m,rx,ry,rz)}
  function orb(p,x,y,z,r,c,m){part(p,ball,x,y,z,r,r,r,c,m)}
  function tube(p,x,y,z,r,h,c,m,rx=0,rz=0){part(p,cyl,x,y,z,r,h,r,c,m,rx,0,rz)}
  function taper(p,x,y,z,r,h,c,m){part(p,cone,x,y,z,r,h,r,c,m)}
  function flush(){
    for(const {parent,geo,mat,matrices,colors} of batches.values()){
      const obj=new T.InstancedMesh(geo,mat,matrices.length);
      matrices.forEach((m,i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,colors[i])});
      parent.add(obj);
    }
    batches.clear();
  }
  function texture(w,h,draw) {
    const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;
  }
  const halo=texture(96,96,(ctx)=>{
    const g=ctx.createRadialGradient(48,48,0,48,48,48);
    for(const [t,a] of [[0,1],[.08,.86],[.23,.38],[.55,.1],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  });
  const pools=new T.MeshBasicMaterial({map:halo,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.64});
  const plane=new T.PlaneGeometry();
  function pool(p,x,y,z,w,d,c){part(p,plane,x,y,z,w,d,1,c,pools,-pi/2)}
  const shadows=new T.MeshBasicMaterial({map:halo,color:0x050515,transparent:true,depthWrite:false,opacity:.9});
  function shade(p,x,y,z,w,d){part(p,plane,x,y,z,w,d,1,0xffffff,shadows,-pi/2)}
  const flares=new Map();
  function glow(p,x,y,z,r,c=gold){
    if(!flares.has(p))flares.set(p,[]);
    flares.get(p).push([x,y,z,r,c]);
  }
  function sprites(parent,arr) {
    const geo=new T.BufferGeometry(),xyz=[],sizes=[],colors=[];
    for (const [x,y,z,r,c] of arr){xyz.push(x,y,z);sizes.push(r);colors.push(...color.set(c).convertLinearToSRGB().toArray())}
    for(const [name,a,n] of [['position',xyz,3],['size',sizes,1],['tint',colors,3]])geo.setAttribute(name,new T.Float32BufferAttribute(a,n));
    const mat=new T.ShaderMaterial({
      uniforms:{px:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`uniform float px;attribute float size;attribute vec3 tint;varying vec3 v;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(px*size*projectionMatrix[1][1]/max(.01,-p.z),1.,380.);
        v=tint*tint*exp(-p.z*p.z*.00027);}`,
      fragmentShader:`varying vec3 v;void main(){float k=max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor=vec4(v,.42*pow(k,3.)+.52*pow(k,16.));}`});
    const obj=new T.Points(geo,mat);obj.renderOrder=3;parent.add(obj);return obj;
  }
  const wood=new T.MeshLambertMaterial({map:texture(512,256,(c,w,h)=>{
    c.fillStyle='#e9ba93';c.fillRect(0,0,w,h);
    for(let i=0;i<1100;i++){
      const x=rand()*700-220,y=rand()*h;c.strokeStyle='rgba(88,33,9,'+rand()*.23+')';
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+90,y+rand()*8-4,x+rand()*420,y);c.stroke();
    }
  })});
  const masonry=new T.MeshLambertMaterial({map:texture(256,512,(c,w,h)=>{
    c.fillStyle='#6d6772';c.fillRect(0,0,w,h);
    for(let j=0;j<32;j++)for(let k=-1;k<5;k++){
      const l=53+rand()*24;c.fillStyle='hsl(222,12%,'+l+'%)';c.fillRect(57*k+(j%2)*28,j*16,55,14.6)
    }
  })});
  // Scalloped boughs, with separate upper surfaces for fresh snow.
  const bough=new T.ConeGeometry(1,1,26,2);
  const bp=bough.attributes.position;
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i),z=bp.getZ(i),a=Math.atan2(z,x);
    const r=1+.16*cos(a*13)+.075*sin(7*a);
    bp.setXYZ(i,x*r,bp.getY(i)+.065*cos(13*a)*Math.hypot(x,z),z*r);
  }
  bough.computeVertexNormals();
  function branch(p,x,y,z,r,h,col){part(p,p===village && (z < -14 || Math.abs(x)>24) ? cone : bough,x,y,z,r,h,r,col,matte,0,y*6)}
  function pine(p,x,y,z,h,snow=true){
    tube(p,x,y+.16*h,z,.036*h,.32*h,timber);
    for(let k=0;k<4;k++){
      const r=h*(.26-k*.041),dy=h*(.32+.172*k),len=h*(.44-k*.024);
      branch(p,x,y+dy,z,r,len,k%2?0x17414b:fir);
      if(snow)branch(p,x,y+dy+.056*h,z,r*.91,len*.84,0xd3e8ff);
    }
  }
  function string(p,x1,x2,y,z,sag,n,rad) {
    const f=x=>y-sag*sin(x*pi);
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,x=mix(x1,x2,a),h=f(a),w=(x2-x1)/n;
      box(p,x+w/2,(h+f(b))/2,z,Math.hypot(w,h-f(b)),rad*.46,rad*.52,dark,matte,Math.atan2(f(b)-h,w));
      orb(p,x,h-rad,z,rad,i%5?yellow:0xff795a,lit);glow(p,x,h-rad,z+.012,rad*12);
    }
  }

  const compact=matchMedia("(pointer:coarse)").matches||Math.min(innerWidth,innerHeight)<547;
  const wick=[];
  const kit={T,wick,room,train,village,box,tube,orb,part,taper,mesh,group,pool,shade,glow,string,rand,matte,lit,wood,masonry,brass,white,timber,yellow,gold,dark,glassBlue,wine,fir,pi,tau,cos,sin,texture,ball,cone,cyl,bough,branch,pine,halo};
  const rail=kit.rail=createRailLight(T,renderer,scene);
  const animateRoom=furnish(kit);
  const channel=river(T,renderer,scene,village);
  function town() {
    const p=village;
    const hill=(x,z)=>.035*Math.abs(x)+Math.max(0,-z-9)*.16;
    buildVillage(kit);
    for(const side of [-1,1])for(let i=0;i<28;i++){
      const z=25-2.33*i,H=hill(5,z);
      box(p,side*4.31,H*.5-.42,z,.76,H+1.1,2.39,0x776a69,masonry);
      box(p,side*4.31,H+.18,z,.81,.19,2.4,white);
      if(i>14)pine(p,side*4.71,H+.2,z,1.3+rand()*2.7);
    }
    for(let i=0;i<164;i++){
      const z=rand()*64-34,side=rand()>.5?1:-1,x=side*(4.57+rand()*.39);
      part(p,ball,x,-.08,z,.61+rand()*.4,.32+rand()*.44,1.16,white);
    }
    for(let side of [-1,1])for(let k=0;k<11;k++){
      const z=24-k*5.33,x=side*4.6;
      if(Math.abs(z)<3)continue;
      const H=hill(x,z);
      tube(p,x,H+1.3,z,.057,2.8,dark);
      for(const [y,r,h] of [[.32,.17,.37],[.55,.13,.12],[.63,.09,.16],[2.3,.095,.19],[2.39,.245,.08],[2.91,.238,.065]])tube(p,x,H+y,z,r,h,dark);
      for(const y of [.71,2.24,2.41,2.87])tube(p,x,H+y,z,.085,.041,0xffffff,brass);
      for(const dx of [-.14,.14])for(const dz of [-.14,.14])tube(p,x+dx,H+2.65,z+dz,.016,.54,dark);
      tube(p,x,H+2.65,z,.162,.52,yellow,lit);
      taper(p,x,H+3,z,.32,.28,dark);orb(p,x,H+3.17,z,.061,gold,lit);
      glow(p,x,H+2.64,z,3,0xffb543);pool(p,x,H+.24,z,3.8,3.8,0xffb657);
      if(k<5)pool(p,side*3.3,-.09,z,1.3,6,0xffb862);
    }
    return buildViaduct(kit);
  }
  const deck=town();
  cutting(T,village,rail,kit);
  const trainRig=buildExpress(kit);
  const roll=trainRig.advance;

  // Gold-rimmed snow globe and its luminous miniature.
  const contact=mesh(room,new T.PlaneGeometry(1.34,1.03),shadows.clone(),0,.012,0);
  contact.rotation.x=-pi/2;
  for(const [y,r,h,col] of [[-.335,.286,.052,0x602a20],[-.31,.291,.018,gold],[-.275,.266,.058,0x862322],[-.239,.283,.019,gold],[-.227,.275,.014,white]]){
    part(globe,new T.CylinderGeometry(r,r,h,64),0,y,0,1,1,1,col===gold?0xffffff:col,col===gold?brass:matte);
  }
  for(let i=0;i<52;i++)orb(globe,.267*cos(i*tau/52),-.275,.267*sin(i*tau/52),.006,i%2?gold:yellow,lit);
  const gem=new T.Shape();
  for(let k=0;k<10;k++){
    const a=k*pi/5,r=k%2?.013:.031;
    gem.lineTo(sin(a)*r,cos(a)*r);
  }
  const star=mesh(globe,new T.ExtrudeGeometry(gem,{depth:.005,bevelThickness:.002,bevelSize:.002,bevelSegments:1}),new T.MeshBasicMaterial({color:0xa6d6ff}),0,.239,0);
  // Ice facets catch the light separately, like the original silver star.
  const facets=[],tones=[];
  for(let k=0;k<10;k++){
    const col=new T.Color([0x75acd9,0xe3f6ff,0x8cbfee,0xcceeff,0xffffff][k%5]);
    facets.push(0,0,.021);
    for(const i of [k,k+1]){
      const r=i%2?.013:.031;
      facets.push(sin(i*pi/5)*r,cos(i*pi/5)*r,.0072);
    }
    tones.push(1.65,1.95,2.31,...col.toArray(),...col.toArray());
  }
  const lensStar=new T.BufferGeometry();
  lensStar.setAttribute('position',new T.Float32BufferAttribute(facets,3));
  lensStar.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  mesh(star,lensStar,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  glow(globe,0,.24,.024,.23,0xafd6ff);
  const core = new T.Color().fromArray(palette);
  const firModel=miniature(kit,globe,core,firPoints,rotation,compact);
  const sparkle=firModel.stars;
  const blizzard=group(globe);
  for(let i=0;i<106;i++){
    const y=rand()*.48-.185,r=Math.sqrt(.119-y*y)*Math.sqrt(rand()),a=rand()*tau;
    glow(blizzard,cos(a)*r,y,sin(a)*r,.005+.013*rand(),white);
  }
  const reflection=new T.WebGLCubeRenderTarget(compact?144:320,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.04,90,reflection);
  // The shell itself is intersected analytically in the optics pass.

  // Curved brass mouldings and cut stars follow the cylindrical base.
  for(const [y,r,th] of [[-.342,.284,.006],[-.307,.291,.005],[-.247,.28,.005],[-.228,.279,.003]]){
    const ring=mesh(globe,new T.TorusGeometry(r,th,8,96),brass,0,y,0);
    ring.rotation.x=pi/2;
  }
  for(let i=0;i<26;i++){
    const a=(i+.25)*tau/26;
    for(const k of [-1,1]){
      part(globe,cube,.267*cos(a),-.275,.267*sin(a),.002,.021,.003,gold,matte,0,pi/2-a,k*.66);
    }
  }
  const snowBed=new T.SphereGeometry(1,96,35,0,tau,0,pi/2);
  const surface=snowBed.attributes.position;
  for(let i=0;i<surface.count;i++){
    const x=surface.getX(i),z=surface.getZ(i);
    surface.setY(i,surface.getY(i)*(1+.12*cos(9*x)*sin(13*z)+.08*sin(16*x+7*z)+.039*sin(x*39)*cos(z*48)+.04*cos(x*22+z*12)));
  }
  snowBed.computeVertexNormals();
  part(globe,snowBed,0,-.222,0,.281,.021,.281,white);
  for(let i=0;i<176;i++){
    const a=rand()*tau,r=Math.sqrt(rand())*.255,d=.002+rand()*.006;
    const y=-.221+.020*Math.sqrt(1-r*r/.075);
    part(globe,ball,r*cos(a),y,r*sin(a),d,d*.54,d,.85>rand()?white:0xc4d9f6);
  }
  const pin=new T.MeshBasicMaterial({color:0xe2f5ff});
  for(let k=0;k<10;k++){
    const a=k*pi*.2;
    const ray=mesh(globe,new T.SphereGeometry(1,8,5),pin,.018*sin(a),.239+.018*cos(a),.001);
    ray.scale.set(.00095,k%2?.023:.034,.001);ray.rotation.z=-a;
  }
  const heavens=texture(3072,1280,(ctx,w,h)=>{
    const bg=ctx.createLinearGradient(0,0,0,h);
    for(const [k,c] of [[0,'#010619'],[.46,'#08132d'],[.65,'#172f53'],[.78,'#7c7392'],[.92,'#374160'],[1,'#29496c']])bg.addColorStop(k,c);
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<5000;i++){
      ctx.globalAlpha=rand()**2*.9;
      const x=rand()*w,y=rand()*.8*h,s=.5+rand()**6*2;
      ctx.fillStyle=i%4?'#d9f0ff':'#ffe4ae';ctx.fillRect(x,y,s,s);
      if(i%57===0)ctx.drawImage(halo.image,x-12,y-12,24,24);
    }
    for(let j=0;j<3;j++)for(let x=0;x<w;x++){
      const l=x/w,a=l*28+j*1.68;
      const y=h*(.478+.048*j+.054*sin(l*14+j*.81)+.032*sin(a+sin(a)*.8));
      const height=58+36*(1+sin(a*3)) +rand()*12;
      const g=ctx.createLinearGradient(0,y-height,0,y+34);
      const col=['#8445cc','#2cbfa1','#468aff'][j];
      g.addColorStop(0,col+'00');g.addColorStop(.8,col+'80');g.addColorStop(1,col+'00');
      ctx.globalAlpha=(.24+.49*(.5+.5*cos(l*29-j*1.8)))*(.89+.11*rand());ctx.fillStyle=g;
      ctx.fillRect(x,y-height,1,height+34);
    }
    ctx.globalAlpha=1;
    const mx=w*.471,my=h*.555;
    ctx.drawImage(halo.image,mx-64,my-86,128,172);
    ctx.fillStyle='#fff3cc';ctx.beginPath();ctx.ellipse(mx,my,14,17,0,0,tau);ctx.fill();
    ctx.globalCompositeOperation='source-over';
    ctx.save();ctx.clip();
    for(let i=0;i<100;i++){
      ctx.fillStyle='rgba(130,105,86,.075)';ctx.beginPath();
      ctx.arc(mx+rand()*28-14,my+rand()*34-17,rand()*2.9,0,tau);ctx.fill();
    }
    ctx.restore();
  });
  const sky=mesh(scene,new T.CylinderGeometry(133,133,250,112,1,true),new T.MeshBasicMaterial({map:heavens,fog:false,side:T.BackSide}),0,56,-105);
  scene.background=new T.Color(0x162a4a);
  flush();
  const points=[sparkle,...Array.from(flares,([p,arr])=>sprites(p,arr))];
  const snowGeo=new T.BufferGeometry(),flakes=[];
  for(let i=0;i<14500;i++)flakes.push(rand()*96-48,rand()*33,rand()*69.9-38);
  snowGeo.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  const snow=new T.Points(snowGeo,new T.ShaderMaterial({
    uniforms:{clock:{value:0},pix:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`uniform float clock;uniform float pix;varying float alpha;
      void main(){vec3 p=position;float k=fract(abs(p.x*56.1));
        p.y=mod(p.y-clock*(.7+k*.93),33.);p.x+=sin(clock*.71+p.z)*.41+.3*cos(clock+p.y);
        vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
        alpha=smoothstep(.2,2.,-q.z)*exp(-q.z*q.z*.00135)*.91;
        gl_PointSize=clamp(pix*(.025+k*.061)/max(.1,-q.z),1.,12.);}`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.92,.97,1.,alpha*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`
  }));scene.add(snow);
  const plume=steam(T,scene);
  // Do not include the moving exhaust in static reflection probes.
  plume.draw(0,trainRig.anchor,false);
  const dolly=flight(T);
  const lean=compact&&((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4);
  let quality=1,period=0,total=0,loadWindows=0,cooldown=0,fast=0;
  // Only wall-clock frame intervals affect quality. Seeking to another view
  // or rendering an offline frame at a chosen world time never changes it.
  function adapt(ms){
    if(!ms||ms<2||ms>200||document.hidden)return;
    if(cooldown>0){cooldown-=ms;return}
    total+=Math.min(100,ms);
    if(++period<(compact?18:24))return;
    const average=total/period;
    total=period=0;
    // On touch screens, allow one early step for sustained 26–36 ms frames.
    // Spare lower resolutions for repeated slow frames, not a 30 Hz cap.
    const threshold=compact&&quality>.87?26:36;
    if(average>threshold){
      fast=0;loadWindows++;
      if(quality>.658&&(average>(compact?43:49)||loadWindows>=2)){
        quality=Math.max(.65,quality*.846);loadWindows=0;cooldown=1230;resize();
      }
    }else{
      loadWindows=0;
      fast=average<20?fast+1:0;
      if(fast>=7&&quality<1){
        quality=Math.min(1,quality*1.085);fast=0;cooldown=4100;resize();
      }
    }
  }
  function resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),portrait=w<h;
    dolly.resize(w/h,entryCanvas?.getBoundingClientRect());
    const budget=lean?638000:compact?1040000:portrait?1390000:1930000;
    const scale=quality*Math.min(devicePixelRatio||1,compact?2:1.7,Math.sqrt(budget/(w*h)));
    const W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale));
    if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
    camera.aspect=w/h;
    for(const item of points)item.material.uniforms.px.value=canvas.height/2;
    snow.material.uniforms.pix.value=canvas.height;
    channel.resize(canvas.width,canvas.height,compact,lean||quality<.8);
    finish.resize(canvas.width,canvas.height);
  }
  const finish=optics(T,renderer,camera,reflection,compact);
  resize();
  globe.position.set(0,9.565,34);
  const illumination=illuminateRoom(T,renderer,scene,room,globe,rail,
    {wood,matte,brass,lit,wick,reflection},compact);
  rail.configure(train,village);
  let disposed=false,captured=false,preheating=false;
  function captureRoom(){
    // No moving objects or self-reflection in the glass probe.
    probe.position.copy(globe.position);
    globe.visible=village.visible=train.visible=snow.visible=false;
    probe.update(renderer,scene);
    illumination.captured();
    globe.visible=village.visible=train.visible=snow.visible=true;
  }
  function draw(t,ms){
    if(!captured){captureRoom();rail.prepare(train,deck);captured=true}
    adapt(ms);
    const distance=t*SPEED,tx=locationAt(t);
    train.visible=tx>-69&&tx<112;
    roll(tx,distance);
    rail.update(tx,trainRig.anchor);
    plume.draw(t,trainRig.anchor,train.visible);
    const pose=dolly.sample(t);
    const {eye,target,fov,shift}=pose;
    camera.fov=fov;camera.position.copy(eye);camera.lookAt(target);camera.updateProjectionMatrix();
    if(shift){
      camera.projectionMatrix.elements[9]=-shift;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    const indoor=ease((eye.z-30.86)/2);
    room.visible=globe.visible=indoor>0;
    if(room.visible){
      animateRoom?.(t);illumination.time(t);
      blizzard.rotation.y=-t*.16;
      lamp.intensity=indoor*(3.42+.09*sin(17*t)+.08*cos(9*t));
      sparkle.material.uniforms.seconds.value=t;
    }else lamp.intensity=0;
    snow.material.uniforms.clock.value=t;

    sky.position.set(eye.x,eye.y+49,eye.z);
    channel.draw(camera,t);
    const macro=ease((eye.z-33.38)/.69)*(1-ease((eye.y-10.12)/.36));
    const weight=Math.max(ease((31.55-eye.z)/5.85),ease((eye.y-10.68)/2.82));
    // Put the focal plane on the front third of the boiler, independent of framing.
    const range=eye.distanceTo(target);
    const focalPoint=V(-1.65,9.93,0).applyMatrix4(trainRig.anchor.matrixWorld);
    const locked=1-ease((focalPoint.distanceTo(target)-2.1)/3);
    const axial=focalPoint.sub(eye).dot(target.clone().sub(eye).normalize());
    const focus=Math.max(1.65,mix(range,axial,locked));
    const aperture=(1-ease((focus-8.4)/12))*weight*(.38+.62*locked);
    finish.paint(scene,macro,Math.max(.265,eye.distanceTo(globe.position)-.041),t,weight,focus,aperture);
    return pose.done;
  }
  // Let the browser finish shader linking, texture upload and the first render
  // before using requestAnimationFrame timestamps as the journey clock.
  async function ready(){
    const gl=renderer.getContext();
    if(!gl.fenceSync||gl.isContextLost())return;
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    if(!fence)return;
    const start=performance.now();
    try{
      do{
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(disposed||gl.isContextLost())return;
        const status=gl.clientWaitSync(fence,0,0);
        if(status!==gl.TIMEOUT_EXPIRED)break;
      }while(performance.now()-start<7000);
    }finally{if(!gl.isContextLost())gl.deleteSync(fence)}
  }
  async function prime(start=0){
    // Let input and the album animation run between the different GPU tasks.
    const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    preheating=true;
    try{
      await yieldFrame();if(disposed)return;
      if(!captured){
        await finish.compile(scene);
        if(disposed)return;
        captureRoom();
        await yieldFrame();if(disposed)return;
        rail.prepare(train,deck);captured=true;
        await yieldFrame();if(disposed)return;
      }
      // The locomotive is hidden inside a tunnel in the first shot.
      if(start<10){draw(16.6);dolly.view(0,0);await yieldFrame();if(disposed)return}
      draw(start);
      await ready();
    }finally{
      preheating=false;
      if(disposed)releaseResources();
    }
  }
  return {draw,ready,prime,resize,flyBack:dolly.flyBack,view:dolly.view,
    orient:firModel.orient,
    dispose(){
      if(disposed)return;
      disposed=true;
      if(!preheating)releaseResources();
    }
  };
  function releaseResources(){
    illumination.dispose();channel.dispose();plume.dispose();rail.dispose();finish.dispose();reflection.dispose();
    const resources=new Set([halo]);
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
      if(o.isInstancedMesh)o.dispose();
    });
    for(const res of resources)res.dispose();
    const gl=renderer.getContext();
    if(!gl.isContextLost()){
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    }
    renderer.resetState();
    renderer.dispose();
  }
}
