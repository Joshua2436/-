// The same seed, branch coordinates and rotational phase as makeTree in index.html.
// Use one depth-tested point cloud. Integrated energy falls as subpixel dots recede.
export function miniature({T,group,orb,brass},globe,core,points,angle,compact){
  const root=group(globe), xyz=[],rgb=[],params=[];
  const scale=.161, bottom=-.19, silver=new T.Color(.49,.76,1.26);
  const dot=(x,y,z,c,width,energy,seed)=>{
    xyz.push(x*scale,y*scale+bottom,z*scale);
    rgb.push(c.r*energy,c.g*energy,c.b*energy);
    params.push(width,seed);
  };
  const count=points?.length/10||0;
  const stride=Math.max(1,Math.ceil(count/(compact?25000:48000)));
  const color=new T.Color();
  for(let i=0;i<count;i+=stride){
    const j=i*10,kind=points[j+9],seed=points[j+8],lum=points[j+7];
    if(kind===3)continue;
    const bright=kind===1||kind===2;
    if(kind>3)color.set(kind===4?0xff5148:0xfbc26c);
    else color.copy(core).multiply(core).lerp(silver,bright?.84:seed*seed*.54);
    dot(points[j],points[j+1],points[j+2],color,
        .00164*Math.min(3.45,points[j+6]),lum*(bright?2.43:kind?1.02:.90)*Math.sqrt(stride),seed);
  }
  // The stand-alone railway preview has no card input.
  if(!count)for(let i=0;i<14000;i++){
    const t=i/14000,a=i*2.399963,r=1.29*(1-t)**.84*(.73+.26*Math.sin(i*1.5));
    dot(r*Math.cos(a),t*2.54,r*Math.sin(a),silver,.0033,.36,t);
  }
  const geometry=new T.BufferGeometry();
  for(const [k,a,n] of [['position',xyz,3],['radiance',rgb,3],['detail',params,2]])
    geometry.setAttribute(k,new T.Float32BufferAttribute(a,n));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:true,blending:T.AdditiveBlending,
    uniforms:{px:{value:1},seconds:{value:0}},
    vertexShader:`uniform float px,seconds;attribute vec2 detail;attribute vec3 radiance;varying vec3 energy;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float size=px*detail.x*projectionMatrix[1][1]/max(.05,-p.z);
        gl_PointSize=clamp(size,1.45,16.);
        float area=min(1.,size/gl_PointSize);
        float gleam=sin(seconds*(1.5+detail.y*2.)+detail.y*512.);
        energy=radiance*area*area*(.85+.15*gleam);
      }`,
    fragmentShader:`varying vec3 energy;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=dot(d,d);
        float a=exp(-21.*r)+.11*exp(-8.*r);
        if(a<.12)discard;
        gl_FragColor=vec4(energy,a);
      }`
  });
  const stars=new T.Points(geometry,material);stars.renderOrder=3;root.add(stars);
  // Match garlandPoint's 5.85 turns and its slower angular velocity.
  const wire=group(root),path=[];
  for(let j=0;j<=672;j++){
    const t=j/672,h=.009+.985*t,a=t*2*Math.PI*5.85+1.11;
    const r=(1.29*(1-h)**.84+.185-.169*t)*(1+.027*Math.sin(t*39)+.013*Math.sin(a*3-t*12));
    const lift=(.038*Math.sin(a+.77)+.035*Math.cos(t*21))*(1-t);
    const v=new T.Vector3(scale*r*Math.cos(a),bottom+scale*(2.54*h+lift)+.003*(1-t),scale*r*Math.sin(a));
    path.push(v);
    if(j%38===13&&t<.87)orb(wire,v.x*.94,v.y-.012,v.z*.94,.0056*(1-.48*t),j%3?0xb51025:0xffc267,j%3?undefined:brass);
  }
  const ribbon=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),734,.00068,5,false),
    new T.ShaderMaterial({
      vertexShader:`varying float facing;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          vec3 radial=normalize(vec3(position.x,0.,position.z));
          facing=smoothstep(-.66,.64,dot(normalMatrix*radial,normalize(-p.xyz)));
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying float facing;
        void main(){gl_FragColor=vec4(mix(vec3(.12,.23,.39),vec3(1.42,2.02,3.),facing),1.);}`
    }));
  wire.add(ribbon);
  function orient(phase){root.rotation.y=-phase;wire.rotation.y=.13*phase}
  orient(angle);
  return {stars,orient};
}