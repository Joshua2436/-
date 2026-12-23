// Tabletop lighting in metres relative to the centre of the runner. The open
// casement and candles are fixed, so their visibility maps are drawn once.
const vertex=`
  varying vec3 P,N,C;
  varying vec2 st;
  uniform vec3 tint;
  void main(){
    mat4 m=modelMatrix;
    vec3 n=normal;
    C=tint;
    #ifdef USE_INSTANCING
      m=m*instanceMatrix;
      mat3 im=mat3(instanceMatrix);
      n=im*(n/max(vec3(1.e-10),vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]))));
    #endif
    #ifdef USE_INSTANCING_COLOR
      C*=instanceColor;
    #endif
    #ifdef USE_COLOR
      C*=color;
    #endif
    N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    vec4 world=m*vec4(position,1.);
    P=world.xyz-vec3(0.,9.2,34.);
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragment=`
  varying vec3 P,N,C;
  varying vec2 st;
  uniform int kind,pattern;
  uniform float cut,shine,metallic,lightTime;
  uniform vec3 lightColour;
  uniform sampler2D cloth,oak,relief,shadowLeft,shadowRight,shadowSky;
  uniform samplerCube roomMap;
  uniform mat4 leftPV,rightPV,skyPV;
  uniform vec3 wick[4];
  uniform float mapsReady;
  const vec3 warm=vec3(1.,.458,.145);
  float sat(float x){return clamp(x,0.,1.);}
  float visibility(sampler2D tex,mat4 pv,vec3 p,float spread,float bias){
    vec4 v=pv*vec4(p,1.);
    if(v.w<=0.)return 1.;
    vec3 q=.5+.5*v.xyz/v.w;
    float edge=1.-smoothstep(.391,.499,max(abs(q.x-.5),abs(q.y-.5)));
    if(edge<=0.||q.z>1.)return 1.;
    float shade=0.;
    for(int j=0;j<6;j++){
      float a=float(j)*2.4;
      vec2 u=spread*vec2(cos(a),sin(a))*(.55+float(j)*.10);
      shade+=step(texture2D(tex,q.xy+u).r,q.z-bias);
    }
    return 1.-.92*edge*shade/6.;
  }
  vec3 fresnel(vec3 f0,float nv){return f0+(1.-f0)*pow(1.-sat(nv),5.);}
  vec3 direct(vec3 albedo,vec3 f0,float alpha,vec3 n,vec3 view,vec3 wi,float area){
    vec3 h=normalize(view+wi);
    float nh=sat(dot(h,n)),nl=sat(dot(wi,n)),nv=max(.022,dot(n,view));
    float a2=min(1.,alpha*alpha+area);
    float d=(a2-1.)*nh*nh+1.;
    float D=a2/(3.141593*d*d);
    float G=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    vec3 F=fresnel(f0,dot(wi,h));
    return (albedo*(1.-F)*.31831+F*(D*G))*nl;
  }
  void main(){
    vec4 texel=pattern==1?texture2D(cloth,st):vec4(1.);
    if(texel.a<cut)discard;
    vec3 base=C*texel.rgb;
    vec3 V=normalize(cameraPosition-vec3(0.,9.2,34.)-P);
    vec3 n=normalize(N);
    if(dot(n,V)<0.)n=-n;
    float rough=shine;
    vec2 uv=abs(n.y)>.62?P.xz:(abs(n.z)>abs(n.x)?P.xy:P.zy);
    vec3 grain=texture2D(relief,uv*vec2(.71,1.36)).rgb;
    if(kind==1){
      vec3 fibre=texture2D(oak,uv*vec2(.71,1.36)).rgb;
      float ratio=clamp(.29+dot(fibre,vec3(8.,15.,3.)),.34,1.73);
      base*=ratio*vec3(1.16,1.05,.91);
      n=normalize(n+.21*vec3(grain.x-.5,grain.y-.5,grain.y-.5));
      rough=clamp(rough+.29*(grain.z-.56),.29,.67);
    }
    if(kind==2){
      base*=vec3(.995,.728,.325);
      n=normalize(n+.023*vec3(grain.x-.5,grain.y-.5,grain.z-.65));
      rough+=.083*(grain.z-.49);
    }
    if(kind==4){
      // Needle clusters and snow on the miniature are lit from within.
      base*=vec3(.93,.97,1.04);
      rough=.82;
    }
    if(kind==6){
      float threads=sin(2637.*uv.x)*sin(2144.*uv.y);
      base*=1.+.088*threads*(1.-smoothstep(.00026,.0012,length(fwidth(uv))));
    }
    vec3 F0=mix(vec3(.04),base,metallic);
    vec3 diff=base*(1.-metallic);
    float alpha=rough*rough;
    float sky=visibility(shadowSky,skyPV,P+n*.002,.0028,.00038);
    vec3 light=direct(diff,F0,alpha,n,V,normalize(vec3(.04,.71,-1.)),.066)*sky*vec3(.36,.602,1.24);
    float roomAO=.48+.52*smoothstep(.005,.142,P.y);
    float table=smoothstep(-.008,.002,P.y)*(1.-smoothstep(.005,.021,P.y));
    float foot=1.-smoothstep(.24,.368,length(P.xz));
    float contact=1.-table*.79*foot;
    vec3 bounced=vec3(.074,.057,.055)+vec3(.119,.144,.196)*(.5+.5*n.y);
    bounced+=vec3(.24,.101,.036)*(.45-.42*n.y)*exp(-abs(P.y)*1.64);
    bounced+=vec3(.19,.065,.012)*exp(-1.6*distance(P,vec3(1.24,.84,-.64)));
    if(kind==4)bounced+=vec3(.27,.33,.41);
    for(int i=0;i<4;i++){
      vec3 d=wick[i]-P;
      float r2=dot(d,d);
      vec3 L=d*inversesqrt(max(.0001,r2));
      float v=1.;
      if(i==0)v=visibility(shadowLeft,leftPV,P+n*.0026,.0032,.00026);
      if(i==3)v=visibility(shadowRight,rightPV,P+n*.0026,.0032,.00032);
      if(i==1||i==2){
        vec3 along=vec3(0.,.365,0.)-P;
        float k=clamp(dot(d,along)/(r2+.0001),0.,1.);
        v=.53+.47*smoothstep(.18,.28,length(along-k*d));
      }
      float a=lightTime*5.7+float(i)*2.1;
      float flicker=1.+.026*(sin(a)+.42*cos(lightTime*13.+float(i)));
      float intensity=(i==0||i==3?.43:.195)*flicker;
      vec3 directLamp=direct(diff,F0,alpha,n,V,L,.0016/max(r2,.001));
      light+=directLamp*(warm*intensity*v/(.029+r2));
      bounced+=warm*(.129*intensity/(r2+.145));
    }
    light+=diff*bounced*mix(roomAO,1.,table);
    if(kind==3){
      float reach=10.;
      for(int j=0;j<4;j++)reach=min(reach,distance(P,wick[j]));
      light=light*.44+base*vec3(1.52,.702,.196)*(.108+exp(-reach*7.62));
    }
    float footShadow=(1.-smoothstep(.153,.189,P.y))*(1.-smoothstep(.032,.208,length(P.xz)))*smoothstep(.133,.147,P.y);
    light*=1.-.88*footShadow;
    if(kind==4)light+=vec3(.072,.031,.012)*base;
    if(kind==7)light=light*.58+vec3(.099,.148,.238)*base;
    vec3 gloss=textureCube(roomMap,reflect(-V,n),5.*rough).rgb;
    light+=mapsReady*fresnel(F0,dot(n,V))*(gloss+.058*bounced)*(1.-.53*rough);
    light+=lightColour;
    gl_FragColor=vec4(light*contact,1.);
  }`;

export function illuminateRoom(T,renderer,scene,room,globe,rail,{wood,brass,matte,lit,wick,reflection},compact){
  const maps=[],origin=room.position;
  function map(size){
    const rt=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    rt.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
    maps.push(rt);return {value:rt.depthTexture};
  }
  const uniform={
    wick:{value:wick.map(v=>new T.Vector3(...v))},lightTime:{value:0},roomMap:{value:null},mapsReady:{value:0},
    oak:rail.timber.uniforms.albedo,relief:rail.timber.uniforms.nrg,
    shadowLeft:map(compact?384:768),shadowRight:map(compact?384:768),shadowSky:map(compact?512:1024),
    leftPV:{value:new T.Matrix4()},rightPV:{value:new T.Matrix4()},skyPV:{value:new T.Matrix4()}
  };
  const oldMaterials=new Set(),kinds=new Map();
  for(const root of [room,globe])root.traverse(o=>{
    if(!o.isMesh)return;
    const old=o.material;
    if(old.transparent||old.isMeshBasicMaterial||old.isShaderMaterial)return;
    o.layers.enable(5);
    if(!kinds.has(old)){
      const timber=old===wood,metal=old===brass,needles=old.vertexColors&&!old.map;
      const wax=old.emissive?.r>0,velvet=!!old.map&&!timber;
      const kind=old.name==='Frost'?7:timber?1:metal?2:wax?3:needles?4:velvet?6:0;
      const material=new T.ShaderMaterial({name:'Candlelight '+kind,
        side:old.side,vertexColors:old.vertexColors,vertexShader:vertex,fragmentShader:fragment,uniforms:{
          ...uniform,kind:{value:kind},tint:{value:old.color},metallic:{value:metal?.78:0},
          shine:{value:metal?.246:timber?.374:wax?.53:old.isMeshPhongMaterial?.218:velvet?.91:.648},
          lightColour:{value:new T.Color(0)},cloth:{value:old.map||null},pattern:{value:velvet?1:0},
          cut:{value:old.alphaTest||0}
        }});
      kinds.set(old,material);
      if(old!==matte&&old!==wood&&old!==brass&&old!==lit)oldMaterials.add(old);
    }
    o.material=kinds.get(old);
  });
  const dmat=new T.MeshDepthMaterial({side:T.DoubleSide});
  function project(i,cam,p,aim,matrix){
    cam.position.copy(p).add(origin);cam.lookAt(aim.clone().add(origin));
    cam.layers.set(5);cam.updateMatrixWorld();
    matrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(new T.Matrix4().makeTranslation(...origin.toArray()));
    renderer.setRenderTarget(maps[i]);renderer.clear();renderer.render(scene,cam);
  }
  const before=renderer.getRenderTarget(),bg=scene.background;
  scene.background=null;scene.overrideMaterial=dmat;
  const center=new T.Vector3(0,.17,0);
  const lamp=()=>new T.PerspectiveCamera(131,1,.028,6.1);
  project(0,lamp(),uniform.wick.value[0],center,uniform.leftPV);
  project(1,lamp(),uniform.wick.value[3],center,uniform.rightPV);
  project(2,new T.OrthographicCamera(-2.31,2.31,2.31,-2.31,.01,10),
    new T.Vector3(.16,3.01,-4),center,uniform.skyPV);
  scene.overrideMaterial=null;scene.background=bg;renderer.setRenderTarget(before);dmat.dispose();
  return {
    captured(){uniform.roomMap.value=reflection.texture;uniform.mapsReady.value=1},
    time(t){uniform.lightTime.value=t},
    dispose(){
      for(const m of maps)m.dispose();
      for(const m of oldMaterials){if(m.map)m.map.dispose();m.dispose()}
    }
  };
}
