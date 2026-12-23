import {line} from './viaduct.js';
// All assets are local. Decode ahead of the first 3D frame while the album is open.
const url=name=>new URL(name,import.meta.url);
async function readImage(file){
  const bitmap=new Image();bitmap.src=url(file);await bitmap.decode();return bitmap;
}
const [packed,grid]=await Promise.all([
  Promise.all(['masonry','powder','oak'].map(name=>
    Promise.all(['albedo','nrg'].map(kind=>readImage(name+'-'+kind+'.webp'))))),
  fetch(url('bridge-light.bin')).then(r=>r.arrayBuffer()).then(buffer=>new Uint8Array(buffer))
]);
if(grid.length!==72*56*52*4)throw Error('Incomplete viaduct probes');

const vertex=`
varying vec3 W,N,C,localP;
varying vec2 st;
void main(){
  mat4 mx=modelMatrix;
  vec3 n=normal;
  C=color;
  localP=position;
  #ifdef USE_INSTANCING
    mx=mx*instanceMatrix;
    mat3 inst=mat3(instanceMatrix);
    n=inst*(n/vec3(dot(inst[0],inst[0]),dot(inst[1],inst[1]),dot(inst[2],inst[2])));
    localP=(instanceMatrix*vec4(position,1.)).xyz;
  #endif
  #ifdef USE_INSTANCING_COLOR
    C*=instanceColor;
  #endif
  st=uv;
  vec4 pt=mx*vec4(position,1.);
  W=pt.xyz;
  N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
  gl_Position=projectionMatrix*viewMatrix*pt;
}`;
const fragment=`
precision highp sampler3D;
uniform sampler3D probes;
uniform sampler2D albedo,nrg,occluders,staticMap;
uniform mat4 sunPV;
uniform vec2 staticTexel;
uniform samplerCube landscape,west,east;
uniform vec3 beamPos,beamDir,moon,skyShade;
uniform vec2 shadowTexel;
uniform mat4 lightMatrix;
uniform vec4 surface;
uniform float power;
varying vec3 W,N,C,localP;
varying vec2 st;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float softShadow(sampler2D map,mat4 proj,vec2 texel,vec3 world,vec3 n,float bias){
  vec4 q=proj*vec4(world+n*bias,1.);
  vec3 p=q.xyz*.5+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.5||p.z<0.||p.z>1.)return 1.;
  vec2 uv=p.xy/texel-.5,f=fract(uv);
  vec2 t=(floor(uv)+.5)*texel;
  float d=p.z-.00037-.00046*(1.-sat(dot(n,moon)));
  vec2 u=vec2(texel.x,0.),v=u.yx;
  float a=mix(step(d,texture2D(map,t).r),step(d,texture2D(map,t+u).r),f.x);
  float b=mix(step(d,texture2D(map,t+v).r),step(d,texture2D(map,t+u+v).r),f.x);
  return mix(mix(a,b,f.y),1.,smoothstep(.42,.498,edge));
}
vec3 track(vec3 p){
  float s=p.x*1.00399+.032*(sin(.12308*p.x+.54)-.514);
  float depth=2.05*(sin(s/16.25+.27)-.266731);
  float lateral=p.z-depth;
  s+=.12615*cos(s/16.25+.27)*lateral;
  return vec3(s,p.y,lateral);
}
vec3 fresnel(float v,vec3 f){return f+(1.-f)*pow(1.-sat(v),5.);}
vec3 direct(vec3 L,vec3 V,vec3 n,float r,vec3 f0,vec3 base){
  float NoL=sat(dot(n,L)),NoV=max(.04,dot(n,V));
  vec3 h=normalize(V+L);
  float NoH=sat(dot(n,h)),VoH=sat(dot(V,h));
  float a=r*r,a2=a*a,k=a*.5;
  float D=a2/(3.14159*pow(NoH*NoH*(a2-1.)+1.,2.)+.0001);
  float Vis=.25/((NoV*(1.-k)+k)*(NoL*(1.-k)+k));
  vec3 F=fresnel(VoH,f0);
  return ((1.-F)*base+min(F*D*Vis,vec3(4.)))*NoL;
}
void main(){
  vec3 view=cameraPosition-W;
  float dist=length(view);
  vec3 V=view/dist,n=normalize(N);
  if(dot(n,V)<0.)n=-n;
  float rough=surface.x,metal=surface.y;
  vec3 color=C,geo=n;
  #ifdef COPPER
  color*=vec3(.88,.496,.142);
  #endif
  vec3 pos=track(W);
  float occ=1.,grain=0.;
  #ifdef ROLLING
    // Fine scuffs, oxidation and grime sit in the vehicle coordinate system,
    // while the reflected image and lights remain in world space.
    vec2 brush=vec2(localP.x*.41+localP.z*.62,localP.y*.72+localP.z*.18);
    vec3 scratch=texture2D(nrg,brush*vec2(.36,1.43)).rgb;
    float chips=texture2D(albedo,brush*.72).r;
    float deposit=smoothstep(.088,.24,chips);
    float soot=.82+.21*smoothstep(8.36,10.2,pos.y);
    color*=soot*mix(1.09,.61,deposit);
    float seam=texture2D(nrg,brush*vec2(4.4,.21)).r;
    float rain=smoothstep(.36,.67,seam)*(.14+.51*deposit);
    color*=1.-rain*.45;
    rough=clamp(rough+.105*(scratch.b-.72)+.2*deposit+.09*rain,.14,.93);
    n=normalize(n+vec3(scratch.r-.5,scratch.g-.5,.02)*.091);
  #endif
  #ifdef RELIEF
    vec3 e=abs(n);
    vec3 tangent=e.y>.68?vec3(1,0,0):normalize(cross(vec3(0,1,0),n));
    vec3 bitangent=normalize(cross(n,tangent));
    tangent=normalize(cross(bitangent,n));
    vec2 uv;
    if(e.y>.68)uv=W.xz*vec2(1.,-sign(n.y));
    else if(e.z>e.x)uv=vec2(W.x*sign(n.z),W.y);
    else uv=vec2(-W.z*sign(n.x),W.y);
    #ifdef STOCK_SNOW
      uv=localP.xz+vec2(0.,localP.y*.4);
    #endif
    uv*=surface.z;
    vec2 g=texture2D(nrg,uv).rg;
    float ro=texture2D(nrg,uv).b;
    vec3 tex=texture2D(albedo,uv).rgb;
    #ifdef SNOW
      g-=vec2(.575);
      color*=clamp(tex*2.43,.67,1.12);
    #else
      g-=.5;
      float luma=dot(tex,vec3(.29,.57,.14));
      #ifdef OAK
        color*=clamp(.23+26.*luma,.21,1.81);
      #else
        vec3 grain2=texture2D(albedo,uv*.233+vec2(.38,.42)).rgb;
        float tone=clamp(.57+4.4*grain2.r,.66,1.34);
        color*=mix(vec3(luma),tex,.31)*11.4*tone+.065;
        occ*=.63+.37*smoothstep(.009,.09,luma);
      #endif
    #endif
    rough=clamp(mix(rough,ro,.41),.24,.95);
    n=normalize(n+(tangent*g.x+bitangent*g.y)*surface.w);
  #else
    vec3 p=localP;
    float scale=length(fwidth(p));
    grain=(noise(floor(p*112.))-.5)*(1.-smoothstep(.005,.025,scale));
    rough=clamp(rough+grain*.105,.16,.97);
    color*=1.+grain*.23;
  #endif
  vec3 gridP=track(W+geo*.16);
  vec4 ambient=texture(probes,vec3(gridP.x/11.4+.5,(gridP.y+.45)/10.6,gridP.z/10.2+.5));
  vec3 bounced=ambient.rgb*ambient.rgb*.3125;
  float sky=ambient.w;
  float terrainShadow=softShadow(staticMap,sunPV,staticTexel,W,geo,.055);
  float shadow=terrainShadow*softShadow(occluders,lightMatrix,shadowTexel,W,geo,.018);
  float side=pos.z<0.?-1.:1.;
  float s=floor(pos.x/11.4)*11.4+5.7;
  vec3 d=vec3(s,7.07,side*1.98)-pos;
  vec3 marker=vec3(s,9.012,side*1.45)-pos;
  float warmth=1.-smoothstep(2.8,5.55,length(marker));
  float lampMask=1.-smoothstep(7.47,7.91,pos.y);
  float lamp=lampMask*.94/(.12+dot(d,d))*(.18+.82*smoothstep(1.,1.5,abs(pos.z)));
  vec3 offset=W-beamPos;
  float along=dot(offset,beamDir);
  vec3 lateral=offset-along*beamDir;
  float beam=1.-smoothstep(.085,.378,length(lateral)/max(.05,along));
  beam*=smoothstep(.0,.32,along)*(1.-smoothstep(10.,20.,along));
  float railShadow=smoothstep(7.47,8.45,pos.y);
  float head=dot(pos.xz-track(beamPos).xz,vec2(1.,0.));
  float pool=smoothstep(-46.8,-45.,head)*(1.-smoothstep(-9.,-6.9,head));
  pool*=.23+.77*smoothstep(-.75,.78,cos(8.395*head));
  pool*=railShadow*exp(-1.65*abs(abs(pos.z)-1.08)-1.1*abs(pos.y-9.7));
  float occl=sky*(.57+.43*n.y);
  vec3 env=vec3(.273,.389,.585)*(.072+.928*occl);
  vec3 amber=vec3(1.,.435,.145);
  // Diffuse spill is strongest at each physical bulb, attenuated along the stone.
  float cableU=fract(pos.x/11.4+.5);
  vec3 bulb=vec3((fract(24.*cableU+.5)-.5)*.475,pos.y-(7.80-2.52*cableU*(1.-cableU)),abs(pos.z)-1.89);
  float festoon=.044/(.044+dot(bulb,bulb))*(1.-smoothstep(.50,1.27,abs(bulb.y)));
  vec3 ambientLight=env+1.65*bounced+amber*(lamp*.14+pool*.96+festoon*1.85);
  float noV=sat(dot(n,V));
  vec3 f0=mix(vec3(.04),color,metal);
  vec3 F=fresnel(noV,f0);
  vec3 base=color*(1.-metal);
  vec3 R=reflect(-V,n);
  float lod=rough*6.05;
  vec3 envSpec=textureLod(landscape,R,lod).rgb;
  #if defined(ROLLING) || defined(WINDOW)
    // Interpolate captures at neighbouring points on the track, no painted highlights.
    float f=smoothstep(0.,24.,abs(W.x));
    vec3 outer=W.x<0.?textureLod(west,R,lod).rgb:textureLod(east,R,lod).rgb;
    envSpec=mix(envSpec,outer,f)*1.55;
  #endif
  envSpec+=vec3(.29,.46,.71)*pow(max(0.,R.y),.85);

  envSpec*=mix(.07,1.,sky);
  vec3 radiance=base*ambientLight*(1.-F*.46);
  radiance+=envSpec*F*(1.-.61*rough);
  radiance+=vec3(.75,.94,1.25)*shadow*direct(moon,V,n,rough,f0,base);
  float service=warmth*(.28/(.045+dot(marker,marker)));
  radiance+=amber*service*(direct(normalize(marker),V,n,rough,f0,base)+.095*base);
  radiance+=amber*lamp*direct(normalize(d),V,n,rough,f0,base);
  radiance+=vec3(1.,.655,.304)*beam*(32./(.5+dot(offset,offset)))*direct(-normalize(offset),V,n,rough,f0,base);
  #ifdef ROLLING
    // Short range falloff below the windows and warm cab. Residual reflected skylight in the running gear.
    float u=railShadow*smoothstep(8.27,9.28,pos.y);
    radiance*=.54+.46*u;
    float rim=smoothstep(.18,1.,1.-noV);
    radiance+=color*vec3(.045,.067,.113)*rim;
    // Cool long highlight from the sky, then smaller speculars from each passing bay.
    vec3 key=normalize(vec3(.32,.68,.68));
    radiance+=1.18*vec3(.77,.89,1.)*direct(key,V,n,rough,f0,base*.18);
    radiance+=amber*service*direct(normalize(marker),V,n,rough,f0,base*.72)*1.16;
    radiance+=F*vec3(.65,.83,1.)*pow(max(0.,R.y),4.)*.62;
    radiance+=amber*color*(.085*pool+.035+.125*exp(-2.6*abs(pos.y-9.18)));
  #endif
  float opacity=1.;
  #ifdef BANK
    vec3 lightTo=vec3(sign(W.x)*4.6,2.82,24.-5.33*floor((24.-W.z)/5.33+.5))-W;
    float footprint=exp(-.36*dot(lightTo.xz,lightTo.xz));
    float arch=1.-smoothstep(.0,3.,abs(pos.z)-.7);
    float pier=exp(-.85*pow(max(.0,abs(s-pos.x)-.8),2.)-.78*pow(max(.0,abs(pos.z)-1.4),2.));
    radiance*=vec3(.325,.396,.52)*(1.-.19*arch-.59*pier);
    radiance+=amber*footprint*.275*(1.-arch);
  #endif
  #ifdef WINDOW
    radiance=F*envSpec*1.25+color*.044;
    opacity=clamp(.115+.86*F.r+.13*pow(1.-noV,2.),.13,.95);
    radiance/=opacity;
  #endif
  #ifdef LUMEN
    radiance=C*power;
    #ifdef CABIN
      // The back wall catches more warm light near the shaded reading lamps.
      float down=10.51-pos.y;
      radiance*=vec3(1.24,1.04,.83)*(.82+1.1*exp(-6.8*down*down));
    #endif
  #endif
  #ifdef SNOW
    radiance+=vec3(.03,.061,.108)*sky*sat(geo.y)*occ;
  #endif
  #ifdef CLIFF
    float snow=smoothstep(.35,.83,geo.y+.28*grain);
    radiance=mix(radiance*.57,vec3(.24,.325,.441)*(.33+.67*shadow),.68*snow);
  #endif
  float fog=1.-exp(-.000185*dist*dist);
  vec3 haze=mix(vec3(.022,.039,.076),vec3(.082,.116,.174),smoothstep(9.,48.,dist));
  gl_FragColor=vec4(mix(radiance*occ,haze,fog),opacity);
}`;

// Dynamic shadow and specular terms stay separate from the precomputed diffuse field.
export function createRailLight(T,renderer,scene) {
  if(!renderer.capabilities.isWebGL2)throw Error('Railway requires WebGL 2');
  const probes=new T.Data3DTexture(grid,72,56,52);
  probes.format=T.RGBAFormat;probes.type=T.UnsignedByteType;
  probes.wrapS=T.RepeatWrapping;probes.minFilter=probes.magFilter=T.LinearFilter;
  probes.unpackAlignment=1;probes.needsUpdate=true;
  const sheets=packed.map(pair=>pair.map((image,i)=>{
    const tex=new T.Texture(image);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
    if(i===0)tex.colorSpace=T.SRGBColorSpace;
    tex.needsUpdate=true;return tex;
  }));
  const small=matchMedia('(pointer: coarse)').matches||innerWidth<680;
  const mapSize=small?768:1536;
  const depth=new T.WebGLRenderTarget(mapSize,mapSize,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  depth.depthTexture=new T.DepthTexture(mapSize,mapSize,T.UnsignedIntType);
  const staticSize=small?1024:2048;
  const staticDepth=new T.WebGLRenderTarget(staticSize,staticSize,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  staticDepth.depthTexture=new T.DepthTexture(staticSize,staticSize,T.UnsignedIntType);
  const sunPV=new T.Matrix4(),staticTexel=new T.Vector2(1/staticSize,1/staticSize);
  const dmat=new T.MeshDepthMaterial({side:T.DoubleSide});
  const moon=new T.Vector3(-.365,.807,-.565).normalize();
  const shadowCamera=new T.OrthographicCamera(-16,16,16,-16,.1,74);
  shadowCamera.layers.set(3);
  const shadowPV=new T.Matrix4();
  const probeTargets=Array.from({length:small?1:3},()=>new T.WebGLCubeRenderTarget(small?96:176,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}));
  const [probeTarget,west=probeTarget,east=probeTarget]=probeTargets;
  const head=new T.Vector3(),dir=new T.Vector3();
  const common={staticMap:{value:staticDepth.depthTexture},sunPV:{value:sunPV},staticTexel:{value:staticTexel},
    probes:{value:probes},landscape:{value:probeTarget.texture},west:{value:west.texture},east:{value:east.texture},lightMatrix:{value:shadowPV},
    shadowTexel:{value:new T.Vector2(1/mapSize,1/mapSize)},occluders:{value:depth.depthTexture},
    moon:{value:moon},beamPos:{value:head},beamDir:{value:dir}};
  function surface(name,r,m,tex=-1,tile=1,bump=1,tag='',power=1){
    const flags={};
    for(const f of tag.split(' '))if(f)flags[f]=1;
    if(tex>=0)flags.RELIEF=1;
    const material=new T.ShaderMaterial({name,defines:flags,side:T.DoubleSide,vertexColors:true,
      uniforms:{...common,surface:{value:new T.Vector4(r,m,tile,bump)},power:{value:power},
        albedo:{value:sheets[Math.max(0,tex)][0]},nrg:{value:sheets[Math.max(0,tex)][1]}},
      vertexShader:vertex,fragmentShader:fragment,
      transparent:!!flags.WINDOW,depthWrite:!flags.WINDOW});
    if(flags.WINDOW){material.forceSinglePass=true;material.side=T.FrontSide}
    return material;
  }
  const materials={
    stone:surface('Weathered limestone',.79,.0,0,.385,1.61),
    dressed:surface('Pale dressed stone',.67,.0,0,.215,.58),
    cliff:surface('Rock cutting',.82,.0,0,.197,1.65,'CLIFF'),
    ballast:surface('Roadbed',.96,.0,0,1.53,2.3),
    snow:surface('Settled snow',.85,.0,1,.8,1.3,'SNOW'),
    cap:surface('Carriage roof snow',.87,.0,1,.74,1.1,'SNOW STOCK_SNOW'),
    bank:surface('Snow at foot of bridge',.9,.0,1,.43,1.44,'SNOW BANK'),
    timber:surface('Sleepers',.69,.0,2,1.3,.95,'OAK'),
    iron:surface('Blackened wrought iron',.56,.59),
    steel:surface('Rail head',.27,.82),
    ice:surface('Ice',.21,.08),
    brass:surface('Brushed brass',.285,.82,-1,1,1,'ROLLING COPPER'),
    paint:surface('Coachwork',.316,.31,-1,1,1,'ROLLING'),
    dark:surface('Cast iron',.515,.53,-1,1,1,'ROLLING'),
    nickel:surface('Polished linkage',.207,.91,-1,1,1,'ROLLING'),
    glass:surface('Window glass',.124,.0,-1,1,1,'WINDOW'),
    lamp:surface('Mantle',.6,.0,-1,1,1,'LUMEN',2.42),
    cabin:surface('Lit coach wall',.65,.0,-1,1,1,'LUMEN CABIN',2.62),
    lining:surface('Compartment',.6,.0,-1,1,1,'LUMEN',1.32)
  };
  const right=new T.Vector3(),up=new T.Vector3(),target=new T.Vector3();
  right.crossVectors(moon,new T.Vector3(0,1,0)).normalize();up.crossVectors(right,moon).normalize();
  return {...materials,icicle:new T.ConeGeometry(1,1,6).rotateX(Math.PI),
    configure(train,village){
      // The static moon projection stays fixed; moving stock uses a separate,
      // texel-snapped map, so the edge of a travelling map cannot brighten the banks.
      train.traverse(o=>{
        if(o.isMesh&&!o.material.transparent&&!o.material.defines?.LUMEN)o.layers.enable(3);
      });
      const altered=new Map();
      village.traverse(o=>{
        if(!o.isMesh||o.material.transparent||o.material.defines?.LUMEN||o.material.name==='Water')return;
        if(o.material.isShaderMaterial&&!o.material.uniforms.probes)return;
        if(o.material.isMeshBasicMaterial&&!o.material.map&&!o.material.vertexColors)return;
        o.layers.enable(4);
        const old=o.material;
        if(!old.isMeshLambertMaterial&&!old.isMeshBasicMaterial)return;
        if(!altered.has(old)){
          const m=old.clone();
          m.onBeforeCompile=program=>{
            program.uniforms.sunTex=common.staticMap;program.uniforms.sunPV=common.sunPV;
            program.vertexShader='varying vec3 fixedPt;\n'+program.vertexShader.replace('#include <worldpos_vertex>',`
              #include <worldpos_vertex>
              vec4 original=vec4(transformed,1.);
              #ifdef USE_INSTANCING
                original=instanceMatrix*original;
              #endif
              fixedPt=(modelMatrix*original).xyz;
            `);
            program.fragmentShader='uniform sampler2D sunTex; uniform mat4 sunPV; varying vec3 fixedPt;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
              vec3 test=(sunPV*vec4(fixedPt,1.)).xyz*.5+.5;
              float shade=0.;
              float bias=.00062+.00089*min(5.,fwidth(test.z)/max(.0001,length(fwidth(test.xy))));
              if(max(abs(test.x-.5),abs(test.y-.5))<.49){
                for(int n=0;n<5;n++){
                  float angle=float(n)*2.4;
                  vec2 tap=test.xy+.00059*vec2(cos(angle),sin(angle));
                  shade+=.20*step(texture2D(sunTex,tap).r,test.z-bias);
                }
              }
              float lamp=smoothstep(.44,.86,outgoingLight.r);
              float proximity=1.-smoothstep(14.,44.,abs(fixedPt.z));
              outgoingLight*=mix(vec3(1.),vec3(.78,.84,.95)*(1.-.52*shade),proximity*(1.-lamp));
              #include <opaque_fragment>
            `);
          };
          m.customProgramCacheKey=()=> 'rail-approaches-1';
          altered.set(old,m);
        }
        o.material=altered.get(old);
      });
    },
    prepare(train,deck){
      const sun=new T.OrthographicCamera(-49,49,42,-42,.1,174);
      sun.layers.set(4);
      const center=new T.Vector3(0,5,-5);
      sun.position.copy(center).addScaledVector(moon,84);sun.lookAt(center);sun.updateMatrixWorld();
      sunPV.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
      const previous=renderer.getRenderTarget(),bg=scene.background;
      scene.background=null;scene.overrideMaterial=dmat;renderer.setRenderTarget(staticDepth);
      renderer.clear();renderer.render(scene,sun);renderer.setRenderTarget(previous);
      scene.overrideMaterial=null;scene.background=bg;
      const prev=[train.visible,deck.visible];
      train.visible=deck.visible=false;
      probeTargets.forEach((rt,i)=>{
        const capture=new T.CubeCamera(.1,200,rt),q=line([0,-24,24][i]);
        capture.position.set(q.x,10.11,q.z);
        capture.update(renderer,scene);
      });
      [train.visible,deck.visible]=prev;
    },
    update(s,anchor){
      anchor.updateWorldMatrix(true,false);
      head.set(.27,10.585,0).applyMatrix4(anchor.matrixWorld);
      dir.set(1,-.238,0).transformDirection(anchor.matrixWorld);
      const mid=line(Math.max(-26,Math.min(27,s-5.4)));
      target.set(mid.x,7.4,mid.z);
      const unit=32/mapSize;
      for(const axis of [right,up]){
        const a=target.dot(axis);
        target.addScaledVector(axis,Math.round(a/unit)*unit-a);
      }
      shadowCamera.position.copy(target).addScaledVector(moon,34);
      shadowCamera.lookAt(target);shadowCamera.updateMatrixWorld();
      shadowPV.multiplyMatrices(shadowCamera.projectionMatrix,shadowCamera.matrixWorldInverse);
      const before=renderer.getRenderTarget(),override=scene.overrideMaterial,background=scene.background;
      scene.background=null;scene.overrideMaterial=dmat;renderer.setRenderTarget(depth);
      renderer.clear();renderer.render(scene,shadowCamera);
      scene.overrideMaterial=override;scene.background=background;renderer.setRenderTarget(before);
    },
    dispose(){
      for(const m of [...sheets.flat(),probes,...probeTargets,depth,staticDepth,dmat])m.dispose();
    }
  };
}
