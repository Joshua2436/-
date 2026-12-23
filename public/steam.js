// The particles in the plume age in the world, independently of dolly motion.
export function steam(T,scene){
  let seed=67812;
  const noise=new Uint8Array(48**3);
  for(let k=0;k<noise.length;k++)noise[k]=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24;
  const volume=new T.Data3DTexture(noise,48,48,48);
  volume.format=T.RedFormat;volume.type=T.UnsignedByteType;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.minFilter=volume.magFilter=T.LinearFilter;volume.needsUpdate=true;
  const clock={value:0},eye={value:new T.Vector3()},cameraSpace=new T.Matrix4();
  const material=new T.ShaderMaterial({
    defines:{STEPS:matchMedia('(pointer:coarse)').matches?11:20},
    uniforms:{clock,eye,field:{value:volume}},transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp sampler3D;
    varying vec3 wp;uniform vec3 eye;uniform float clock;uniform sampler3D field;
    float sampleNoise(vec3 p){
      return texture(field,p*.066).r*.54+texture(field,p*.171).r*.31+texture(field,p*.365).r*.15;
    }
    float plume(vec3 p){
      float d=.09-p.x;
      if(d<0.||d>14.)return 0.;
      float t=clock-d*.231;
      float w=.211+.168*d;
      vec2 u=p.yz-vec2(.925*sqrt(d)+.138*d,.24*sin(t*2.1)*sqrt(d)+d*.099);
      u.y+=.16*sin(1.47*d-1.51*clock)*min(1.,d*.36);
      p.x+=clock*4.28;
      p.y-=clock*.69;
      float f=sampleNoise(p/(.95+.024*d)+.25*sin(p.zyx));
      float r=length(u)/w;
      float core=1.-smoothstep(.26,1.57,r+2.02*(.568-f));
      float eddy=.68+.32*sin(10.6*t);
      return core*(.62+.87*f)*eddy*smoothstep(.0,.09,d)*(1.-smoothstep(4.9,13.9,d))/(.205+.084*d);
    }
    void main(){
      vec3 D=normalize(wp-eye),invD=1./D;
      vec3 a=(vec3(-14.,-.32,-2.9)-eye)*invD,b=(vec3(.38,7.42,4.)-eye)*invD;
      vec3 t=min(a,b),s=max(a,b);
      float start=max(0.,max(max(t.x,t.y),t.z)),stop=min(min(s.x,s.y),s.z);
      float ds=max(0.,stop-start)/float(STEPS);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 p=eye+D*(start+ds*jitter);
      float vis=1.;vec3 scattered=vec3(0.);
      for(int i=0;i<STEPS;i++){
        float f=plume(p);
        if(f>.002){
          float a=1.-exp(-ds*f*.69);
          float through=exp(-plume(p+vec3(-.11,.36,-.16))*.66);
          vec3 l=mix(vec3(.071,.094,.121),vec3(.321,.428,.542),through);
          l+=vec3(.19,.107,.038)*exp(-p.y*.78);
          scattered+=vis*a*l;
          vis*=1.-a;
        }
        p+=D*ds;
      }
      if(vis>.998)discard;
      gl_FragColor=vec4(scattered/max(.001,1.-vis),1.-vis);
    }`
  });
  const g=new T.BoxGeometry(14.38,7.74,6.9).translate(-6.81,3.55,.55);
  const cloud=new T.Mesh(g,material);
  cloud.renderOrder=1;
  cloud.onBeforeRender=(_,world,cam)=>{
    cameraSpace.copy(cloud.matrixWorld).invert();
    eye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(cameraSpace);
  };
  scene.add(cloud);
  return {draw(t,anchor,visible){
    clock.value=t;
    cloud.position.set(-.75,11.25,0).applyMatrix4(anchor.matrixWorld);
    cloud.rotation.y=anchor.parent.rotation.y;
    cloud.visible=visible;
  },dispose(){volume.dispose()}};
}
