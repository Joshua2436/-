// High frequency highlights and soft lens halation are resolved at different scales.
export function optics(T,renderer,camera,reflection,compact){
  const buffer = (depthBuffer=false)=>new T.WebGLRenderTarget(2,2,{depthBuffer,colorSpace:T.SRGBColorSpace});
  const image=buffer(true),bright=buffer(),haze=buffer(),diffuse=buffer();
  const hdr=renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  if(hdr){image.texture.type=T.HalfFloatType;image.texture.colorSpace=T.LinearSRGBColorSpace}
  image.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);
  if(renderer.capabilities.isWebGL2 && !compact && innerWidth>800)image.samples=Math.min(4,renderer.capabilities.maxSamples);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),null);
  const orthographic=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const step={value:new T.Vector2()},macro={value:0},focus={value:1},clock={value:0};
  function pass(uniforms,shader){
    return new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 st; void main(){ st=uv;gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:'varying vec2 st; uniform vec2 stepUV; uniform sampler2D src;\n'+shader});
  }
  const shine=pass({src:{value:image.texture},stepUV:step},`
    vec3 bright(vec2 p) {
      vec3 c=texture2D(src,p).rgb;
      return c*smoothstep(.33,.89,max(c.r,max(c.g,c.b)));
    }
    void main(){
      vec2 d=stepUV;
      gl_FragColor=vec4(.25*(bright(st+d)+bright(st-d)+bright(st+vec2(d.x,-d.y))+bright(st+vec2(-d.x,d.y))),1.);
    }`);
  const blur=pass({src:{value:bright.texture},stepUV:{value:new T.Vector2()}},`
    void main(){
      vec3 c=texture2D(src,st).rgb*.227;
      c+=.3162*(texture2D(src,st+stepUV*1.385).rgb+texture2D(src,st-stepUV*1.385).rgb);
      c+=.0703*(texture2D(src,st+stepUV*3.231).rgb+texture2D(src,st-stepUV*3.231).rgb);
      gl_FragColor=vec4(c,1.);
    }`);
  const railway={value:new T.Vector3()};
  const sphere={value:new T.Vector3()},lens={value:new T.Vector2()};
  const worldFromEye={value:new T.Matrix3()},windowLens={value:new T.Vector4()},portal={value:0};
  const finish=pass({src:{value:image.texture},stepUV:step,depthMap:{value:image.depthTexture},glowMap:{value:diffuse.texture},macro,focus,clock,sphere,lens,railway,worldFromEye,windowLens,portal,glassRoom:{value:reflection.texture}},`
    uniform sampler2D depthMap,glowMap;
    uniform float macro,focus,clock;uniform vec3 railway;uniform vec3 sphere;uniform vec2 lens;
    float depthAt(vec2 p){return .025/(1.-texture2D(depthMap,p).x*.999903846);}
    float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    uniform samplerCube glassRoom;
    uniform mat3 worldFromEye;
    uniform vec4 windowLens;
    uniform float portal;
    // A thin, air-filled crystal globe. Trace through the two concentric
    // surfaces. A background ray also crosses the glass on the far side.
    // We reproject onto the available scene depth, with an environment probe
    // supplying the reflected radiance and directions of total reflection.
    const float outerR=.37,innerR=.3638,ior=1.509;
    float exitLength(vec3 p,vec3 d,float r){
      float b=dot(p,d);
      return -b+sqrt(max(0.,b*b+r*r-dot(p,p)));
    }
    vec3 sampleRoom(vec3 start,vec3 direction){
      // Correct for the offset between the surface point and the probe centre.
      vec3 walls=mix(vec3(-2.82,-.358,-1.58),vec3(2.82,2.57,3.41),step(vec3(0.),direction));
      vec3 dist=(walls-start)/(direction+vec3(1.e-6));
      float stepToWall=max(.0,min(dist.x,min(dist.y,dist.z)));
      vec3 reflected=textureCube(glassRoom,start+direction*stepToWall,.46).rgb;
      return reflected;
    }
    vec2 shell(vec2 uv,float depth,out vec4 reflection,out float edge){
      reflection=vec4(0.);edge=0.;
      vec3 ray=normalize(vec3((uv*2.-1.-windowLens.xy)*lens,-1.));
      float z=dot(sphere,ray),h=outerR*outerR-dot(sphere,sphere)+z*z;
      float pixel=max(.00003,2.*lens.y*stepUV.y*.74*z);
      if(z<0.||h<=-pixel)return uv;
      float hit=z-sqrt(max(0.,h));
      float sceneT=depth/(-ray.z);
      if(hit<=.0004||hit>=sceneT)return uv;
      vec3 p=ray*hit-sphere,n=normalize(p);
      vec3 start=worldFromEye*p;
      if(start.y<-.234)return uv;
      float coverage=smoothstep(-pixel,pixel,h)*smoothstep(.0004,.032,hit)*smoothstep(-.234,-.221,start.y);
      vec3 inside=refract(ray,n,1./ior);
      float a=dot(p,inside),b=a*a-dot(p,p)+innerR*innerR;
      vec3 pin=p-inside*(a+sqrt(max(0.,b))),n2=normalize(pin);
      vec3 transmitted=refract(inside,n2,ior);
      float tir=1.-smoothstep(.002,.018,dot(transmitted,transmitted));
      vec3 R=worldFromEye*reflect(ray,n);
      vec3 room=sampleRoom(start,R);
      // The secondary surface produces a dimmer displaced reflection.
      vec3 echo=reflect(inside,n2);
      vec3 exitP=pin+echo*exitLength(pin,echo,outerR);
      vec3 ghost=refract(echo,-normalize(exitP),ior);
      if(dot(ghost,ghost)>.1)room=mix(room,sampleRoom(worldFromEye*exitP,worldFromEye*ghost),.33);
      float cosi=max(.0,dot(-ray,n));
      float F=.0406+.9594*pow(max(0.,1.-cosi),5.);
      F=mix(2.*F/(1.+F),1.,tir);
      vec3 lobe=vec3(0.);
      for(int k=0;k<4;k++){
        vec3 wick=k==0?vec3(-1.02,.435,-.17):k==1?vec3(-.74,.238,-.09):k==2?vec3(-.583,-.116,.206):vec3(1.371,.221,.293);
        vec3 w=wick-start;
        vec3 miss=(w-R*max(0.,dot(w,R)))*vec3(1.,.42,1.);
        float r2=dot(miss,miss);
        float speck=exp(-r2/.00074)*6.9+.43*exp(-r2/.013);
        lobe+=vec3(1.,.507,.194)*speck;
      }
      // Extra reflection at the double rim only. Keep the centre clear.
      edge=coverage*(1.-smoothstep(.001,.022,h));
      reflection=vec4(coverage*(F*(room+lobe)+vec3(.063,.116,.168)*edge),coverage*F);
      if(tir>.5)return uv;
      vec3 ro=pin+sphere,rd=transmitted;
      vec3 farPoint=pin-transmitted*(2.*dot(pin,transmitted));
      if(sceneT>length(farPoint+sphere)){
        vec3 exitDir=refract(transmitted,-normalize(farPoint),1./ior);
        vec3 back=farPoint+exitDir*exitLength(farPoint,exitDir,outerR);
        ro=back+sphere;rd=refract(exitDir,-normalize(back),ior);
      }
      if(rd.z>=-.009)return uv;
      vec3 point=ro+rd*max(0.,(-depth-ro.z)/rd.z);
      vec2 wp=.5+.5*(point.xy/(-point.z*lens)+windowLens.xy);
      // Keep a depth discontinuity outside the silhouette from leaking in.
      vec2 delta=wp-uv;
      float valid=1.-smoothstep(.028,.094,length(delta));
      vec2 q=uv+delta*coverage*valid;
      return depthAt(q)<-ray.z*hit?uv:q;
    }
    void main(){
      vec2 coord=st;
      vec4 reflection=vec4(0.);
      float edge=0.;
      if(portal>.0&&sphere.z<.0)coord=shell(st,depthAt(st),reflection,edge);
      float z=depthAt(coord);
      float radius=macro*min(8.,abs(1.-focus/z)*10.)*min(1.45,.00145/stepUV.y);
      float mixRail=railway.x,focusRail=railway.y,iris=railway.z;
      // Circle of confusion from the actual perspective depth and focus plane.
      float defocus=clamp(abs(1.-focusRail/max(.35,z))-.183,0.,1.4);
      defocus*=mix(.52,1.,smoothstep(.7,1.3,z/focusRail));
      radius+=min(8.,defocus*6.65)*iris*min(1.7,.00137/stepUV.y);
      if(macro>0. && sphere.z<0.) {
        vec3 ray=normalize(vec3((st*2.-1.-windowLens.xy)*lens,-1.));
        float sep=length(cross(ray,sphere));
        float rim=1.-smoothstep(.003,.027,abs(sep-.37));
        radius*=1.-max(edge,rim*.92);
        if(sep<.37 && z<focus+.42)radius*=.41;
      }
      vec3 c=texture2D(src,coord).rgb;
      float rand=grain(gl_FragCoord.xy);
      vec2 turn=vec2(cos(rand*6.283),sin(rand*6.283));
      float occ=0.;
      float aoRange=.045*min(18.,z);
      float taps=1.;
      const int tapCount=${compact?9:16};
      for(int i=0;i<tapCount;i++){
        float r=(float(i)+.65)/float(tapCount);
        turn=mat2(-.737,-.676,.676,-.737)*turn;
        vec2 delta=stepUV*turn;
        vec2 q=coord+delta*sqrt(r)*radius;
        if(radius>.4){
          float weight=smoothstep(.25,.86,depthAt(q)/max(.01,min(z,mix(focus,focusRail,mixRail))));
          c+=texture2D(src,q).rgb*weight;taps+=weight;
        }
        float d=z-depthAt(coord+delta*(2.+r*r*13.));
        occ+=smoothstep(.025,.22,d/aoRange)*(1.-smoothstep(.55,1.7,d/aoRange));
      }
      c/=taps;
      c*=1.-.612*occ/float(tapCount);
      c=c*(1.-reflection.a)+reflection.rgb;
      vec3 bloom=texture2D(glowMap,coord).rgb;
      vec3 raw=c;
      // The same exposure curve carries us from tungsten into moonlight.
      vec3 interior=c*vec3(1.145,1.011,.968)+bloom*vec3(.342,.241,.158);
      c=interior*(1.78*interior+.243)/(interior*(1.65*interior+.89)+.38);
      c=pow(max(c,vec3(.0)),vec3(1.055,1.029,1.014))+vec3(.0018,.0026,.0052);
      if(mixRail>0.){
        float mist=smoothstep(14.,76.,z);
        vec3 film=raw*vec3(.91,.968,1.08)+bloom*vec3(.275,.203,.158);
        float lum=dot(film,vec3(.2126,.7152,.0722));
        film=mix(vec3(lum),film,.92-.21*mist);
        film=mix(film,vec3(.048,.079,.159),mist*.16);
        // Soft shoulder, no RGB hard-clipping at the engine lamps.
        film=max(film,vec3(0.));
        film=film*(1.68*film+.325)/(film*(1.53*film+.83)+.33);
        film=pow(film,vec3(1.071,1.039,1.006))+vec3(.0016,.0024,.0052);
        c=mix(c,film,mixRail);
      }
      vec2 offset=st-.5;
      c*=1.-.72*dot(offset,offset);
      c=pow(c,vec3(.454545));
      c+=.011*(grain(gl_FragCoord.xy+fract(clock)*41.)-.5);
      gl_FragColor=vec4(c,1.);
    }`);
  function render(mat,target){
    quad.material=mat;renderer.setRenderTarget(target);renderer.render(quad,orthographic);
  }
  return {
    async compile(world){
      if(!renderer.compileAsync||!renderer.extensions.has('KHR_parallel_shader_compile'))return;
      const before=renderer.getRenderTarget();
      const pending=[];
      try{
        renderer.setRenderTarget(image);
        pending.push(renderer.compileAsync(world,camera));
        const fx=new T.Scene();
        for(const material of [shine,blur,finish])fx.add(new T.Mesh(quad.geometry,material));
        renderer.setRenderTarget(null);
        pending.push(renderer.compileAsync(fx,orthographic));
      }finally{renderer.setRenderTarget(before)}
      await Promise.all(pending);
    },
    resize(w,h){
      step.value.set(1/w,1/h);
      image.setSize(w,h);
      for(const buffer of [bright,haze,diffuse])buffer.setSize(Math.ceil(w/4),Math.ceil(h/4));
    },
    paint(world,k,d,t,mixRail=0,range=1,iris=0){
      railway.value.set(mixRail,range,iris);
      macro.value=k;focus.value=d;clock.value=t;
      renderer.setRenderTarget(image);renderer.render(world,camera);
      sphere.value.set(0,9.565,34).applyMatrix4(camera.matrixWorldInverse);
      lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      worldFromEye.value.setFromMatrix4(camera.matrixWorld);
      windowLens.value.set(-camera.projectionMatrix.elements[8],-camera.projectionMatrix.elements[9],0,0);
      portal.value=camera.position.z>33.65?1:0;
      render(shine,bright);
      blur.uniforms.src.value=bright.texture;blur.uniforms.stepUV.value.set(1.5/bright.width,0);render(blur,haze);
      blur.uniforms.src.value=haze.texture;blur.uniforms.stepUV.value.set(0,1.5/bright.height);render(blur,diffuse);
      render(finish,null);
    },
    dispose(){for(const item of [image,bright,haze,diffuse,shine,blur,finish,quad.geometry])item.dispose()}
  };
}
