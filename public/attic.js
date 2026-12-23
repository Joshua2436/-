export function furnish({T,wick,room:p,box,tube,orb,part,mesh,pool,shade,glow,string,rand,matte,lit,wood,brass,timber,yellow,fir,wine,pi,tau,cos,sin,texture,ball,cyl}) {
  const gilt=0xffefbf,mahogany=0x67382b,shine=new T.MeshPhongMaterial({shininess:48,specular:0xffcc98}),flat=new T.PlaneGeometry();
  function cloth(red){return new T.MeshLambertMaterial({side:T.DoubleSide,map:texture(512,1024,(c,w,h)=>{
    c.fillStyle=red?'#86182c':'#fff4df';c.fillRect(0,0,w,h);c.fillStyle=red?'#e6b571':'#d7af84';
    function star(x,y,r){
      c.beginPath();
      for(let j=0;j<16;j++){const a=j*pi/8,R=r*(j%2 ? .27:j%4 ? .65:1);c.lineTo(x+R*sin(a),y+R*cos(a))}
      c.closePath();c.fill()
    }
    for(let i=0;i<512;i+=64)for(let j=0;j<h;j+=64)star(i+(j%128?0:32),j+32,red?4:12);
    if(red)for(let side of [0,1]){
      c.save();if(side){c.translate(512,0);c.scale(-1,1)}
      for(let x of [8,13,21,61,67])c.fillRect(x,0,x===13?4:1.5,h);
      for(let j=0;j<h;j+=64){
        star(41,j+32,18);c.strokeStyle='#eac996';c.lineWidth=1.35;c.beginPath();c.moveTo(41,j+7);
        c.lineTo(58,j+32);c.lineTo(41,j+57);c.lineTo(24,j+32);c.closePath();c.stroke()
      }
      c.restore()
    }
    for(let j=0;j<h;j+=3){c.fillStyle='rgba(10,0,0,.13)';c.fillRect(0,j,w,1)}
  })})}
  const runner=cloth(true),paper=cloth(false),drape=runner.clone();drape.vertexColors=true;
  const curtain=new T.PlaneGeometry(1,1,88,32),pos=curtain.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)+.5,v=pos.getY(i)+.5,tie=Math.exp(-(((v-.39)*6.6)**2)),fold=cos(u*tau*6.5+.42*sin(v*7+2*u));
    pos.setXYZ(i,1.24+u*1.24+(.43-.72*u)*tie-.31*v**4,3.49*v-.71,-1.09+.081*fold*(1-.43*tie));
    const light=.53+.34*fold+.03*cos(u*92);colors.push(light,light,light)
  }
  curtain.setAttribute('color',new T.Float32BufferAttribute(colors,3));curtain.computeVertexNormals();
  box(p,0,-.95,1,9,.16,7,mahogany,wood);box(p,0,3.05,1,8,.2,7,timber,wood);
  box(p,0,-.49,-1.66,3,1.24,.22,mahogany,wood);box(p,0,2.96,-1.66,4,1.22,.22,mahogany,wood);
  for(const h of [.115,2.35]){box(p,0,h,-1.54,3.1,.115,.54,0x945230,wood);box(p,0,h-.013,-1.26,3.1,.015,.025,gilt,brass)}
  const powder=new T.MeshLambertMaterial({color:0xc6d9f3});
  powder.name='Frost';
  const weathered=new T.MeshPhongMaterial({color:0x627285,specular:0x869ba8,shininess:18});
  for(const s of [-1,1]){
    box(p,s*3.12,1,-1.66,3.54,4.4,.22,mahogany,wood);box(p,s*2.9,1,1,.12,4.4,5.3,0x17433b);
    for(let k=0;k<9;k++)box(p,s*2.8,1,k*.6-1.54,.095,4,.055,mahogany,wood);
    box(p,s*1.34,1.23,-1.5,.15,2.42,.35,0x874624,wood);box(p,s*1.245,1.23,-1.35,.021,2.48,.038,gilt,brass);
    mesh(p,curtain,drape).scale.x=s;
    for(const h of [.605,.625,.644,.665,.685])tube(p,s*1.84,h,-1.055,.013,.69,gilt,brass,0,pi/2);
    tube(p,s*1.535,.5,-1,.009,.33,gilt,brass);orb(p,s*1.535,.34,-1,.039,gilt,brass);
    for(const z of [-1.78,-2.91])box(p,s*1.31,1.23,z,.083,2.26,.083,mahogany,wood);
    for(const y of [.17,1.31,2.31]){box(p,s*1.31,y,-2.355,.084,.08,1.23,0x8e5934,wood);box(p,s*1.267,y,-1.773,.084,.086,.127,0xc2aa71,brass);tube(p,s*1.222,y,-1.71,.026,.14,gilt,brass);for(const f of [-1,1])tube(p,s*1.222,y+.069*f,-1.71,.028,.007,0x93704b,weathered)}
    box(p,s*1.31,1.24,-2.345,.046,2.13,.04,mahogany,wood);
    // A rebate, putty line and fasteners keep their own silhouettes on the
    // close pass. The sash is hinged along the jamb and fully open.
    for(const z of [-1.78,-2.345,-2.91]){
      const surf=z===-2.345?1.282:1.263;
      box(p,s*surf,1.24,z,.009,2.15,.029,0x673413,wood);
      for(const e of [-1,1])box(p,s*1.289,1.24,z+e*(z===-2.345?.025:.049),.014,2.14,.008,0xb28a61,wood);
    }
    for(const y of [.17,1.31,2.31]){
      box(p,s*1.265,y,-2.345,.009,.029,1.17,0x703614,wood);
      for(const e of [-1,1])box(p,s*1.28,y+e*.045,-2.345,.014,.008,1.12,0xb89971,wood);
      for(const z of [-1.78,-2.91])for(const f of [-1,1])
        orb(p,s*1.26,y,z+f*.021,.005,0xa38b68,weathered);
    }
    for(const y of [.43,1.97]){
      box(p,s*1.252,y,-1.887,.021,.066,.28,0x403c36,weathered);
      tube(p,s*1.233,y,-1.744,.019,.114,0xffdf98,brass);
      for(const z of [-1.813,-1.965])orb(p,s*1.241,y,z,.008,gilt,brass);
    }
    for(const y of [.221,1.357,2.361]){
      box(p,s*1.31,y,-2.393,.087,.015,1.106,0xffffff,powder);
      for(let k=0;k<17;k++){
        const z=-1.86-.064*k;
        part(p,ball,s*1.303,y+.002,z,.042+.003*sin(k),.012+.006*cos(3*k+y),.061,0xffffff,powder)
      }
    }
    const pane=new T.MeshPhongMaterial({color:0xa6dafa,transparent:true,opacity:.061,depthWrite:false,side:T.DoubleSide});
    pane.forceSinglePass=true;
    pane.onBeforeCompile=prog=>{
      prog.fragmentShader=prog.fragmentShader.replace('#include <opaque_fragment>',`
        float grazing=1.-abs(dot(normalize(vViewPosition),normal));
        diffuseColor.a+=.27*pow(grazing,4.);
        outgoingLight+=vec3(.031,.068,.124);
        #include <opaque_fragment>
      `);
    };
    mesh(p,new T.PlaneGeometry(1.1,2.1),pane,s*1.31,1.24,-2.345).rotation.y=pi/2;
  }
  box(p,0,.185,-1.744,2.52,.024,.126,0xffffff,powder);
  for(let k=-26;k<=26;k++)part(p,ball,k*.047,.196,-1.755,.073,.012+.004*cos(k*.77),.071,0xffffff,powder);
  for(let i=0;i<7;i++)box(p,0,-.053,.8-i*.277,4.5,.104,.274,i%2?0x79452c:0x864125,wood);
  box(p,0,-.112,.93,4.5,.032,.028,gilt,brass);part(p,flat,0,.004,0,1.04,1.87,1,0xffffff,runner,-pi/2);
  const needles=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.43,map:texture(256,128,c=>{
    c.lineCap='round';
    function spray(x,y,dx,dy){
      function line(a,b,h,k,w,col){c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(a,b);c.lineTo(h,k);c.stroke()}
      line(x,y,x+dx,y+dy,4,'#654c2e');
      for(let i=0;i<56;i++){
        const k=i/55,a=x+dx*k,b=y+dy*k,r=(10+rand()*12)*(1-k*.69),t=Math.atan2(dy,dx)+(i%2?1:-1)*(.65+rand()*.57);
        line(a,b,a+r*cos(t),b+r*sin(t),2.7,['#3c7451','#184d45','#1f6a59','#698a5d'][i%4])
      }
    }
    for(let i=0;i<6;i++)for(let s of [-1,1])spray(22+i*29,64,64,s*(49-i*3));
    spray(0,64,247,0)
  })});
  function sprig(x,y,z,l,a,b=0,r=0){part(p,flat,x,y,z,l,l*.5,1,0xffffff,needles,r,b,a)}
  for(let j=0;j<60;j++){
    const x=(j-30)*.046,y=2.18-.074*cos(x*5);
    sprig(x,y,-1.18+.08*rand(),.38,pi*j-.35+rand()*.52,rand()-.5);
    if(j%3===1)orb(p,x,y-.065,-1.04,.026+rand()*.028,j%2?wine:gilt,j%2?shine:brass)
  }
  string(p,-1.42,1.42,2.19,-1.06,.31,30,.014);
  for(const s of [-1,1])string(p,s>0?1.21:-2.2,s>0?2.2:-1.21,1.86,-.87,.95,14,.021);
  tube(p,1.27,.18,-.62,.06,.36,timber);tube(p,1.27,.092,-.62,.155,.185,0x862820,wood);
  for(let k=0;k<10;k++){
    const len=.44-.036*k,h=.4+k*.116;part(p,cyl,1.27,h,-.62,len*.58,.135,len*.58,fir);
    for(let i=0;i<18;i++){const a=i*tau/18+k*7.4;sprig(1.27+.62*len*cos(a),h+.033*rand(),-.62+.62*len*sin(a),len*1.16,-.46+rand()*.33,-a,rand()*.53)}
  }
  for(let i=0;i<85;i++){
    const k=i/85,a=k*34,r=(1-k)*.478+.042,x=1.27+r*cos(a),y=.305+1.15*k,z=-.62+r*sin(a);
    orb(p,x,y,z,.011,i%5?yellow:0xff6342,lit);glow(p,x,y,z,.165);
    if(i%3===0)orb(p,x,y-.055,z,.034,i%2?wine:gilt,i%2?shine:brass)
  }
  for(let i=0;i<4;i++)part(p,ball,1.27,1.55,-.62,.018,i%2 ? .061:.092,.018,yellow,lit,0,0,i*pi/4);
  glow(p,1.27,1.55,-.62,.47);
  const loop=new T.TorusGeometry(.5,.058,6,24);
  for(const [x,y,z,s,col] of [[.83,0,.018,.346,0x97162b],[1.175,0,.18,.24,0x17534b],[.773,.346,.042,.163,0xf2c892],[-1.46,0,-.32,.42,wine]]){
    shade(p,x,y+.01,z,s*2.8,s*2.8);box(p,x,y+s*.48,z,s*1.12,s*.96,s,col,paper);
    box(p,x,y+s*.915,z,s*1.18,s*.167,s*1.05,col,paper);
    box(p,x,y+s*.5,z,s*.126,s*1.015,s*1.066,gilt,brass);box(p,x,y+s*.5,z,s*1.19,s*1.014,s*.122,gilt,brass);
    for(const k of [-1,1]){
      part(p,loop,x+k*s*.127,y+s*1.08,z,s*.29,s*.134,s*.45,gilt,brass,.05,k*.47,k*.35);
      box(p,x+k*s*.167,y+s*1.024,z+.12*s,s*.39,.006,s*.084,gilt,brass,0,0,-k*.56)
    }
    orb(p,x,y+s*1.06,z,s*.055,0xffdd87,brass)
  }
  for(let i=0;i<3;i++){
    const x=-.943+i*.024,y=.041+i*.082,z=-.14+i*.014,col=[0x70212d,0x21483b,0x773426][i];
    box(p,x,y,z,.6,.079,.41,col);box(p,x,y,z+.007,.577,.056,.412,0xeac487,wood);
    for(const k of [-1,1])box(p,x,y+k*.035,z,.623,.011,.436,col);
    part(p,cyl,x-.292,y,z,.043,.436,.043,col,matte,pi/2);
    for(let t of [-.17,-.14,.14,.17])part(p,cyl,x-.292,y,z+t,.045,.008,.045,gilt,brass,pi/2)
  }
  const lathe=(pts,n)=>new T.LatheGeometry(pts.map(([r,h])=>new T.Vector2(r,h)),n);
  const holder=lathe([[0,0],[.084,0],[.091,.011],[.09,.022],[.07,.03],[.068,.04],[.027,.055],[.018,.074],[.036,.086],[.036,.097],[.022,.105],[.021,.137],[.055,.147],[.068,.155],[.07,.167],[.057,.174],[0,.174]],32);
  const wax=new T.MeshPhongMaterial({color:0xe5cdb3,specular:0xefbb77,emissive:0x603213});
  const flameGeo=lathe([[0,0],[.009,.004],[.0125,.013],[.010,.025],[.005,.038],[.001,.052],[0,.056]],24),flameMat=new T.MeshBasicMaterial({color:new T.Color(3.8,2.03,.85)}),flames=[];
  for(const [x,z,h,y,s] of [[-1.02,-.17,.275,.246,1.42],[-.74,-.09,.21,.246,.65],[-.583,.206,.139,0,.43],[1.371,.293,.325,0,1.3]]){
    const base=y+.167*s,top=base+h;wick.push([x,top+.043,z]);part(p,holder,x,y,z,1,s,1,gilt,brass);
    tube(p,x,base+h*.5,z,.046,h,0xffffff,wax);tube(p,x,top,z,.046,.006,0xffd99f,lit);
    for(let i=0;i<8;i++){const a=i*pi*.25;part(p,ball,x+.044*cos(a),top-.018,z+.044*sin(a),.004,.012+rand()*.012,.004,0xffffff,wax)}
    tube(p,x,top+.013,z,.0026,.029,0x32160d);
    flames.push(mesh(p,flameGeo,flameMat,x,top+.014,z));glow(p,x,top+.04,z,.31,0xff9529);glow(p,x,top+.035,z,.123,yellow);
    pool(p,x,y+.004,z,.89,.76,0xff8c32);shade(p,x+.021,y+.005,z-.024,.52,.5)
  }
  shade(p,-.94,.006,-.14,1.5,1.46);shade(p,1.25,.006,-.57,1.84,1.7);
  for(const side of [-1,1])for(let i=0;i<24;i++){
    const x=side*(.48+i*.036),z=.52+.083*cos(i*.23);
    sprig(x,.033+rand()*.036,z,.236,pi*i+(i%3===0 ? .36:-.59),.21*cos(i),-1.25);
    if(!(i%5)){
      const r=i%2 ? .032:.061;orb(p,x,r+.021,z,r,i%2?gilt:wine,i%2?brass:shine);tube(p,x,2*r+.024,z,.011,.014,gilt,brass);shade(p,x,.006,z,.33,.3)
    }
    if(i%3===2){orb(p,x,.067,z-.074,.009,yellow,lit);glow(p,x,.067,z-.074,.13)}
  }
  // Real geometry opposite the table is visible in the curved glass.
  box(p,0,1.18,3.47,5.93,4.2,.19,0x4c2722,wood);
  for(let k=-8;k<=8;k++)box(p,k*.35,1.16,3.365,.018,4.01,.021,0x622e25,wood);
  const frosted=new T.MeshBasicMaterial({color:new T.Color(1.27,.655,.253)});
  const glowSilk=new T.MeshBasicMaterial({color:new T.Color(2.9,1.27,.43)});
  for(const s of [-1,1]){
    const a=s*1.87;
    box(p,a,1.52,3.317,1.12,1.74,.084,timber,wood);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      box(p,a+i*.321,1.53+j*.52,3.254,.30,.49,.022,0xffffff,frosted);
    tube(p,s*2.53,.18,1.25,.028,2.14,gilt,brass);
    const shade=new T.CylinderGeometry(.155,.31,.39,48);
    mesh(p,shade,glowSilk,s*2.53,1.28,1.25);
    tube(p,s*2.53,1.5,1.25,.037,.08,gilt,brass);
  }
  return t=>flames.forEach((f,i)=>{const a=sin(t*5.7+i*2.1)+.42*cos(t*13+i);f.rotation.z=.054*a;f.scale.y=1+.067*a});
}
