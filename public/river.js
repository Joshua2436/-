// A clipped, mirrored camera sees only surfaces above the river. The wave field
// changes sample direction, never the position of the bridge or the coaches.
export function river(T,renderer,scene,parent){
  const level=-.12,mirror=new T.PerspectiveCamera();
  const reflection=new T.WebGLRenderTarget(2,2,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const pv=new T.Matrix4(),frustum=new T.Frustum(),matrix=new T.Matrix4();
  const visibleBox=new T.Box3(new T.Vector3(-4,level-.12,-39),new T.Vector3(4,level+.12,30));
  const plane=new T.Plane(new T.Vector3(0,1,0),-level);
  const clip=new T.Plane(),c=new T.Vector4(),q=new T.Vector4(),aim=new T.Vector3();
  const clock={value:0},texel={value:new T.Vector2()};
  const water=new T.ShaderMaterial({
    uniforms:{reflected:{value:reflection.texture},pv:{value:pv},clock,texel},
    vertexShader:`varying vec3 world;
      void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform mat4 pv;uniform sampler2D reflected;uniform float clock;
    uniform vec2 texel;varying vec3 world;
    float h(vec2 x){
      vec3 y=fract(vec3(x.xyx)*vec3(.1031,.11369,.13787));
      y+=dot(y,y.yzx+19.19);return fract((y.x+y.y)*y.z);
    }
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);
    }
    void main(){
      vec3 V=normalize(cameraPosition-world);float d=length(cameraPosition-world);
      vec2 x=world.xz,t=vec2(.081,.463)*clock;
      float a=noise(x*vec2(2.,12.)+t),b=noise(x*vec2(4.,34.)-t*2.3),f=noise(x*vec2(1.6,3.)-t*.41);
      float crest=.55*(a-.5)+.31*(b-.5)+.19*(f-.5);
      vec3 n=normalize(vec3(.014*(b-f),1.,.115*crest));
      float fr=.042+.958*pow(1.-clamp(dot(n,V),0.,1.),5.);
      vec4 w=pv*vec4(world,1.);
      vec2 st=w.xy/w.w*.5+.5;
      st+=vec2(.009*(a-f),.055*crest)*(.62+.38*(1.-smoothstep(4.,18.,d)));
      vec2 g=texel*vec2(.87,1.85);
      vec3 r=.48*texture2D(reflected,st).rgb+.26*(texture2D(reflected,st+g).rgb+texture2D(reflected,st-g).rgb);
      vec3 col=vec3(.004,.016,.026)*(.66+f*.4)+r*(.235+.675*fr);
      float ice=smoothstep(3.37,4.13,abs(x.x)+.168*noise(x*3.2)+.21*noise(x*7.54));
      col=mix(col,vec3(.187,.276,.358)*(.72+.83*noise(x*6.21)),ice);
      col=mix(col,vec3(.048,.078,.132),smoothstep(25.,77.,d)*.81);
      gl_FragColor=vec4(col,1.);
    }`
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(8.85,82),water);
  sheet.rotation.x=-Math.PI/2;sheet.position.set(0,level,-7);parent.add(sheet);
  return {
    resize(width,height,compact=false,lean=false){
      const k=Math.min(lean?.365:compact?.46:.5,(lean?384:compact?568:800)/Math.max(width,height));
      const w=Math.max(2,Math.round(width*k)),h=Math.max(2,Math.round(height*k));
      reflection.setSize(w,h);texel.value.set(1/w,1/h);
    },
    draw(camera,time){
      clock.value=time;
      camera.updateMatrixWorld();
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix);
      if(!frustum.intersectsBox(visibleBox))return;
      const eye=camera.position;
      mirror.position.copy(eye);mirror.position.y=2*level-eye.y;
      camera.getWorldDirection(aim);aim.y*=-1;aim.add(mirror.position);
      mirror.up.copy(camera.up);mirror.up.y*=-1;mirror.lookAt(aim);
      mirror.updateMatrixWorld();mirror.projectionMatrix.copy(camera.projectionMatrix);
      // Oblique near plane replaces the bottom of the reflected viewing frustum.
      clip.copy(plane).applyMatrix4(mirror.matrixWorldInverse);
      c.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
      const m=mirror.projectionMatrix.elements;
      q.set((Math.sign(c.x)+m[8])/m[0],(Math.sign(c.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
      c.multiplyScalar(2/c.dot(q));m[2]=c.x;m[6]=c.y;m[10]=c.z+1;m[14]=c.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      pv.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const before=renderer.getRenderTarget();
      sheet.visible=false;renderer.setRenderTarget(reflection);
      renderer.render(scene,mirror);
      sheet.visible=true;renderer.setRenderTarget(before);
    },
    dispose(){reflection.dispose()}
  };
}
