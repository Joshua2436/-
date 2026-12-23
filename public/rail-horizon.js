// Backdrop of the viaduct. The skyline, cliffs and tree silhouettes are geometry,
// so the bell tower and train still occlude them correctly in travelling shots.
function hash(i,j){
  let n=Math.imul(i,1597334677)^Math.imul(j,3812015801);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,z){
  const a=Math.floor(x),b=Math.floor(z);
  let u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;
}
export function peaks(T,p){
  const g=new T.BufferGeometry(),v=[],ix=[];
  const nx=440,nz=114;
  function ridge(x,z){
    const u=x+8.2*(noise(.043*x,.047*z)-.5)+2.1*(noise(x*.14,z*.12)-.5);
    const a=Math.max(0,1-Math.abs(z-100+6*Math.sin(u*.052))/37);
    const b=Math.max(0,1-Math.abs(z-69+8*Math.cos(u*.083))/26);
    const summit=(x0,h,w)=>h*Math.max(0,1-Math.abs(u-x0)/w);
    const main=Math.max(summit(-96,23,24),summit(-58,19,34),summit(-33,25,29),summit(-11,13,28),summit(26,21,31),summit(43,18,29),summit(85,28,42));
    const base=Math.max((14+main+12*noise(.069*u,.057*z))*a,(10+11*noise(u*.043,z*.069)+4*Math.cos(.142*u))*b);
    const cut=1-Math.abs(2*noise(.113*u+1.7,.08*z)-1);
    const erosion=1-Math.abs(2*noise(.285*u,.093*z)-1);
    const shelf=noise(u*.51,z*.195);
    return 5.5+base+Math.min(1,base*.12)*(cut*6.3+erosion*3+shelf*1.7+noise(u*.91,z*.37))-(z<50?50-z:0)*.81;
  }
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=(i/nx-.5)*300,d=39+j*.82;
    v.push(x,ridge(x,d),-d);
    if(i&&j){const k=j*(nx+1)+i;ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
  const mat=new T.ShaderMaterial({
    vertexShader:`varying vec3 wp,wn;void main(){
      wp=position;wn=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 wp,wn;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 u=fract(p);u=u*u*(3.-2.*u);
      vec2 i=floor(p);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec3 n=normalize(wn);
      vec2 x=vec2(wp.x+.49*wp.y,wp.y-.13*wp.z);
      float a=noise(x*.41);
      float b=noise(x*vec2(2.7,1.5)+2.1*a);
      float sediment=noise(x*vec2(.8,4.)+a);
      float mask=smoothstep(.43,.82,n.y+(a-.5)*.58+(b-.5)*.36+.17*sediment);
      float light=max(0.,dot(n,normalize(vec3(-.58,.48,-.32))));
      float dark=.64+.36*a+.12*b;
      vec3 rock=vec3(.008,.014,.026)*dark;
      vec3 snow=mix(vec3(.039,.078,.141),vec3(.341,.487,.706),light*light);
      float low=smoothstep(9.,27.,wp.y);
      vec3 c=mix(rock,snow*dark,mask*(.26+.74*low));
      float haze=.065+.42*(1.-low)+.28*smoothstep(64.,151.,-wp.z);
      c=mix(c,vec3(.068,.106,.178),haze);
      gl_FragColor=vec4(c,1.);
    }`
  });
  p.add(new T.Mesh(g,mat));
}
// Sprays grow outwards and droop with the weight of the snow. No closed cone layers.
export function spruceGeometry(T,near){
  const pts=[],cols=[],c=new T.Color();
  let seq=0;
  function v(x,y,z,tint,k){pts.push(x,y,z);c.set(tint).multiplyScalar(k);cols.push(c.r,c.g,c.b)}
  const count=near?88:25;
  const rand=()=>hash(seq++,near?881:87);
  for(let j=0;j<count;j++){
    const u=j/count,angle=j*2.39996+rand()*.35;
    const a=.174+u*.815,r=(1-u)**.75*(.116+rand()*.097);
    const l=Math.cos(angle),m=Math.sin(angle),h=near?5:3;
    const y=a-.052*rand(),flex=.039+rand()*.093,lit=(.34+.47*u+.21*Math.cos(angle+1.7))*(.58+.4*rand());
    for(let k=0;k<h;k++){
      const w=k/h,b=(k+1)/h,row=r*(.28-.18*w);
      const x=r*w,z=r*b,tip=y-flex*(1-u)*w+.042*w**5,end=y-flex*(1-u)*b+.042*b**5;
      for(const sign of [-1,1]){
        const spread=row*(.36+rand()*.84)*sign;
        const xx=l*x-m*spread,zz=m*x+l*spread;
        const leafY=tip-.034*rand()-.019;
        const snow=rand()>.23;
        v(l*x,tip,m*x,0x14251f,.53);v(xx,leafY,zz,0x27433f,.58);v(z*l,end,z*m,0x214036,1.03);
        if(snow){
          v(x*l,tip+.014,m*x,0xb5c7d6,lit);
          v(xx,leafY+.011,zz,0x667987,lit*.77);
          v(z*l,end+.009,z*m,0xd2e4ef,lit);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  return g;
}
