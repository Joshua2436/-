// An arc length parameter, in metres, is shared by the masonry, rails and running gear.
// Integrating dx/ds leaves the slope dz/ds analytic, including at the inflections.
const A=2.05, F=16.25, B=.27, h=.125, count=1280;
const zAt=s=>A*(Math.sin(s/F+B)-Math.sin(B));
const dz=s=>A/F*Math.cos(s/F+B);
const dx=s=>Math.sqrt(1-dz(s)**2);
const X=new Float64Array(2*count+1);
for(let i=1;i<=count;i++)for(const k of [-1,1]) {
  const a=(i-1)*k*h,b=i*k*h;
  X[count+k*i]=X[count+k*(i-1)]+k*h*(dx(a)+4*dx(.5*(a+b))+dx(b))/6;
}
export function line(s,lateral=0){
  const k=Math.max(-count,Math.min(count-1,Math.floor(s/h))),t=s/h-k;
  const a=X[count+k],b=X[count+k+1];
  const v=dz(s),u=Math.sqrt(1-v*v);
  return {x:a+(b-a)*t-v*lateral,z:zAt(s)+u*lateral,yaw:-Math.asin(v),u,v};
}
export const RAIL=8.29, HALF=.66;
export const SPEED=3.9, PERIOD=208;
// Both ends of the wrap are inside the mountain, including the end of the last coach.
export const locationAt=t=>((SPEED*(t-16.6)+9.23+79)%PERIOD+PERIOD)%PERIOD-79;
export function poseAt(s,half){
  const a=line(s-half),b=line(s+half);
  return {x:.5*(a.x+b.x),z:.5*(a.z+b.z),yaw:-Math.atan2(b.z-a.z,b.x-a.x)};
}
export function buildViaduct({T,village,group,mesh,box,part,ball,tube,orb,glow,rail,pi}){
  const deck=group(village), steel=rail.iron, patina=rail.steel;
  deck.name='Stone viaduct';
  const span=11.4, spring=2.03, radius=4.86;
  const streams=new Map(), rgb=new T.Color();
  let seed=4259283;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function at(s,y,d){
    const {x,z}=line(s,d);
    return [x,y,z];
  }
  function face(material,c,a,b,d,e){
    if(!streams.has(material))streams.set(material,{position:[],color:[],index:[]});
    const stream=streams.get(material),i=stream.position.length/3;
    rgb.set(c);
    for(const pt of [a,b,d,e]){stream.position.push(...pt);stream.color.push(rgb.r,rgb.g,rgb.b)}
    stream.index.push(i,i+1,i+2,i+2,i+3,i);
  }
  // Sweep a cross-section with separate normals for the head, web and foot of each rail.
  function sweep(start,end,poly,material,c,step=.48){
    const n=Math.ceil((end-start)/step);
    let a=poly.map(([y,z])=>at(start,y,z));
    for(let i=1;i<=n;i++){
      const s=start+i*(end-start)/n,b=poly.map(([y,z])=>at(s,y,z));
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length;
        face(material,c,a[j],b[j],b[k],a[k]);
      }
      a=b;
    }
  }
  function slab(lo,hi,w,material,c,bevel=.02){
    sweep(-62,62,[[lo,w-bevel],[lo+bevel,w],[hi-bevel,w],[hi,w-bevel],[hi,bevel-w],[hi-bevel,-w],[lo+bevel,-w],[lo,bevel-w]],material,c);
  }
  function block(s,y,d,l,height,w,c,material=steel,rot=0){
    const {x,z,yaw}=line(s,d);
    box(deck,x,y,z,l,height,w,c,material,rot,0,yaw);
  }
  // Extrude an individual stone in the local curved wall, with a recessed mortar gap.
  function voussoir(x,pts,depth,c,m){
    const f=pts.map(([s,y])=>at(x+s,y,depth)),b=pts.map(([s,y])=>at(x+s,y,-depth));
    face(m,c,f[0],f[1],f[2],f[3]);face(m,c,b[3],b[2],b[1],b[0]);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(m,c,b[i],b[j],f[j],f[i])}
  }
  const arc=(a,r)=>[r*Math.cos(a),spring+r*Math.sin(a)];
  for(let k=-5;k<=5;k++){
    const x=k*span;
    const m=rail.stone;
    const end=x+span/2;
    // Splayed foot and projecting spring course. Keep the piers clear of the river channel.
    voussoir(end,[[-1.055,-1.1],[1.055,-1.1],[.842,spring],[-.842,spring]],1.59,0x918479,m);
    block(end,.09,0,2.38,1.07,3.68,0x685e59,m);
    block(end,.65,0,2.28,.14,3.61,0x8a7a68,rail.dressed);
    block(end,spring-.075,0,2.14,.25,3.55,0xb3a18c,rail.dressed);
    block(end,spring-.264,0,1.92,.13,3.33,0x907d6d,rail.dressed);
    for(const sign of [-1,1]){
      block(end,spring+.068,sign*1.635,2.05,.062,.23,0xe1ebfd,rail.snow);
      block(x+sign*(radius+span/2)/2,4.8,0,span/2-radius+.012,5.565,3.07,0xa59787,m);
    }
    // Continuous soffit and spandrels. Quoins sit proud of the wall instead of z-fighting it.
    for(let j=0;j<48;j++){
      const a=pi*j/48,b=pi*(j+1)/48;
      const [p,y]=arc(a,radius),[q,Y]=arc(b,radius);
      const P=x+p,Q=x+q;
      for(const d of [-1.535,1.535]){
        const v=[at(Q,Y,d),at(P,y,d),at(P,7.58,d),at(Q,7.58,d)];
        if(d<0)v.reverse();
        face(m,0xa59787,...v);
      }
      face(m,0x796d61,at(Q,Y,-1.535),at(P,y,-1.535),at(P,y,1.535),at(Q,Y,1.535));
    }
    for(let j=0;j<29;j++){
      const a=pi*j/29+.00155,b=pi*(j+1)/29-.00155;
      const r=radius-.044-(j===14?.095:0),R=radius+.49+(j===14?.095:rand()*.032);
      const tint=rgb.set(0xbcad99).multiplyScalar(.65+rand()*.38).getHex();
      voussoir(x,[arc(b,r),arc(a,r),arc(a,R),arc(b,R)],1.575+.022*rand(),tint,rail.dressed);
    }
    for(const sign of [-1,1]){
      // Warm festoons sit outboard of the snow lip and follow the real rail curve.
      // Each span ties into the bracket on both piers. No additional point lights.
      const bulbs=24,off=1.89*sign;
      const droop=u=>7.87-2.52*u*(1-u);
      for(let i=0;i<bulbs;i++){
        const u=i/bulbs,v=(i+1)/bulbs,a=x+span*(u-.5),dy=droop(v)-droop(u);
        block(a+span/(2*bulbs),droop(u)+dy/2,off,Math.hypot(span/bulbs,dy)+.006,.015,.015,0x36251a,steel,Math.atan2(dy,span/bulbs));
        const b=line(a,off),y=droop(u)-.07;
        block(a,y+.04,off,.026,.073,.026,0x402518,steel);
        const tint=(i+2*k)%5?0xffbc63:0xffe2ac;
        orb(deck,b.x,y,b.z,i%6?.042:.053,tint,rail.lamp);
        glow(deck,b.x,y,b.z+sign*.016,i%6?.52:.66,0xff983b);
      }
      block(end,7.86,1.79*sign,.055,.06,.31,0x403127,steel);
      // Brackets carry the sidewalk.
      for(let j=-2;j<=2;j++){
        const a=x+j*2.28;
        block(a,7.39,sign*1.558,.265,.34,.215,0x887767,rail.dressed);
        block(a,7.54,sign*1.6,.39,.115,.255,0xcebfaa,rail.dressed);
      }
      const d=1.786*sign,o=line(end,d);
      block(end,6.43,1.57*sign,.083,1.63,.091,0x1c201f);
      block(end,7.08,d,.205,.32,.165,0xffd497,rail.lamp);
      for(const y of [6.886,7.26])block(end,y,d,.298,.082,.267,0x2c302e);
      for(const side of [-1,1])block(end+side*.097,7.08,d+.088*sign,.018,.35,.021,0x292d2b);
      glow(deck,o.x,7.05,o.z+sign*.14,1.46,0xffab58);
      const l=sign*1.45,c=line(end,l);
      block(end,8.569,l,.068,.844,.068,0x1e221f);
      block(end,8.901,l,.175,.052,.175,0x362b20);
      tube(deck,c.x,9.012,c.z,.058,.168,0xffbd63,rail.lamp);
      tube(deck,c.x,9.105,c.z,.097,.044,0x2d241d,steel);
      tube(deck,c.x,9.137,c.z,.061,.03,0x6e5741,steel);
      for(const off of [-.048,.048])block(end+off,9.011,l+sign*.042,.012,.166,.016,0x362b20);
      glow(deck,c.x,9.026,c.z+sign*.058,.88,0xff9743);
    }
  }
  slab(7.575,7.731,1.745,rail.dressed,0xa29481,.028);
  slab(7.731,7.916,1.64,rail.stone,0x77685a);
  slab(7.915,8.018,1.713,rail.dressed,0x514a45);
  slab(8.018,8.107,1.59,rail.ballast,0x706b60,.03);
  // Rails are centred on ±660 mm. Wheel radii are measured from this exact running surface.
  const profile=[[8.157,-.074],[8.157,.074],[8.169,.074],[8.184,.014],[8.237,.011],[8.251,.035],[8.281,.036],[RAIL,.025],[RAIL,-.025],[8.281,-.036],[8.251,-.035],[8.237,-.011],[8.184,-.014],[8.169,-.074]];
  for(const sign of [-1,1]){
    const d=sign*HALF;
    sweep(-61,61,profile.map(([y,z])=>[y,z+d]),patina,0x797475,.32);
    // A shallow drift, wind cut on the track side.
    const h=sign*1.445;
    sweep(-61,61,[[8.023,-.54],[8.166,-.37],[8.208,-.21],[8.222,.045],[8.166,.205],[8.036,.24]].map(([y,z])=>[y,sign*z+h]),rail.snow,0xe0e9f5);
    for(const y of [8.52,8.982]){
      const r=y>8.7?.023:.014;
      sweep(-61,61,[[y-r,h+r],[y+r,h+r],[y+r,h-r],[y-r,h-r]],steel,0x272827);
    }
    for(let j=-43;j<=43;j++){
      const s=j*1.395;
      block(s,8.554,h,.035,.865,.035,0x282724);
      block(s,8.242,h,.11,.12,.106,0x3e3a38);
      block(s,8.958,h,.066,.061,.065,0x4c4a43);
      if(Math.abs(s)<40){
        const r=rand()*.7+.29;
        block(s+r*.5,9.012,h,r,.022,.057,0xd8e6f2,rail.snow);
        const ice=line(s+.39,sign*1.69);
        if(rand()<.48)part(deck,rail.icicle,ice.x,7.972,ice.z,.012,.085+.145*rand(),.013,0xaccadd,rail.ice);
      }
    }
  }
  for(let i=-104;i<=104;i++){
    const s=i*.586;
    block(s,8.109,0,.245,.096,2.238,0x6e5240,rail.timber);
    if(Math.abs(s)>39)continue;
    for(const sign of [-1,1]){
      for(const a of [-1,1])block(s,8.187,sign*(HALF+.094*a),.098,.059,.049,0x443832);
      if(rand()<.71)block(s,8.174,sign*.966,.224,.047,.241,0xd5ddeb,rail.snow);
      if(rand()<.34){
        const b=line(s,sign*1.376);
        part(deck,ball,b.x,8.18,b.z,.24+.24*rand(),.046+.051*rand(),.165+.101*rand(),0xdde9f5,rail.snow,0,b.yaw);
      }
    }
  }
  for(const [mat,b] of streams){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.color,3));g.setIndex(b.index);g.computeVertexNormals();
    mesh(deck,g,mat);
  }
  return deck;
}
