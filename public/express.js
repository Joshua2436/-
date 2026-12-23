import {RAIL,HALF,line,poseAt} from './viaduct.js';
export function buildExpress({T,train,box:box0,tube:tube0,orb:orb0,part,mesh,group,glow,rail,white,yellow,gold,pi,tau,cos,sin,texture,ball}) {
  const half=pi/2,railY=RAIL,K=0x202326,I=0x788086,R=0x8c291e,L=0x681a1d,G=0x174138,W=0xffffff;
  const matte=rail.dark,lit=rail.lamp,brass=rail.brass,enamel=rail.paint,polished=rail.nickel;
  const barrel=new T.CylinderGeometry(1,1,1,48),plane=new T.PlaneGeometry(),wheelBlank=new T.CylinderGeometry(1,1,1,48);
  const box=(p,x,y,z,w,h,d,c,m=matte,...angles)=>box0(p,x,y,z,w,h,d,c,m,...angles);
  const tube=(p,x,y,z,r,h,c,m=matte,...angles)=>tube0(p,x,y,z,r,h,c,m,...angles);
  const orb=(p,x,y,z,r,c,m=matte)=>orb0(p,x,y,z,r,c,m);
  // The local origin of each body is the centre of the chord between its pivots.
  const trucks=[],frames=[];
  function body(center,wheelbase,name){
    const root=group(train);root.name=name;
    const mount=group(root,-center,0,0);
    frames.push({root,center,halfBase:wheelbase/2});
    return mount;
  }
  let p=body(-2.655,4.23,'No. 25 · engine');
  const engine=p;
  const along=(x,y,z,r,l,c,m=matte)=>part(p,barrel,x,y,z,r,l,r,c,m,0,0,half);
  const trim=(x,y,z,r,l)=>along(x,y,z,r,l,W,brass);
  const ell=(x,y,z,w,h,d,c,m=matte)=>part(p,ball,x,y,z,w,h,d,c,m);
  const panel=(x,y,z,w,h,m,s)=>part(p,plane,x,y,z,w,h,1,W,m,0,s<0?pi:0);
  const plate=line=>new T.MeshBasicMaterial({map:texture(512,128,(c,w,h)=>{
    c.fillStyle='#361820';c.fillRect(0,0,w,h);c.lineWidth=5;c.strokeStyle='#e79e45';c.strokeRect(5,5,w-10,h-10);
    c.fillStyle='#ffe69e';c.textAlign='center';c.textBaseline='middle';c.font='bold 78px Georgia';c.fillText(line,w/2,h*.53,w*.93)
  })});
  const no=plate('Nº 25'),badge=plate('✦ N O Ë L ✦');
  const rods=[],wheels=[];
  const seal=new T.TorusGeometry(1,.032,8,48).rotateY(half);
  const rim=new T.TorusGeometry(1,.044,6,42);
  function wheel(x,r,s){
    const y=railY+r,z=HALF*s;
    // The larger flange is on the gauge side. The outer tread bears on the rail head.
    part(p,wheelBlank,x,y,z,r,.123,r,0x9b9c96,polished,half);
    part(p,wheelBlank,x,y,z-s*.073,r+.023,.021,r+.023,0x47403b,matte,half);
    part(p,wheelBlank,x,y,z+s*.061,r-.036,.018,r-.036,0x11151a,matte,half);
    part(p,rim,x,y,z+s*.08,r-.048,r-.048,r-.048,r>.5?R:0x626464,enamel);
    tube(p,x,y,z+s*.099,r*.23,.052,I,polished,half);
    tube(p,x,y,z+s*.139,r*.134,.031,0x45342c,matte,half);
    const w=group(p,x,y,z+s*.084);wheels.push([w,s,r]);
    const num=r>.5?8:5;
    for(let i=0;i<num;i++)box(w,0,0,0,(r-.055)*2,.036,.044,r>.5?R:0x4c4c4c,enamel,pi*i/num);
    if(r>.5){
      box(w,-.349,0,0,.115,.442,.036,0x482927,matte);
      tube(w,.258,0,s*.046,.074,.077,0x8b7763,polished,half);
    }
  }
  box(p,-2.8,8.84,0,5.8,.5,1.1,K);box(p,-2.68,9.16,0,6.14,.19,1.075,G,enamel);
  box(p,-2.73,9.265,0,6.19,.052,1.085,K);
  // The flanges crest above the running board. Split the footway into
  // clear spans and form a concentric steel splasher over each driving axle.
  const drivers=[-4.77,-3.55,-2.33],axisY=railY+.569;
  const clearRadius=.619,lip=.029,arcAngle=Math.asin((9.265-axisY)/clearRadius);
  const shape=new T.Shape();
  shape.absarc(0,0,clearRadius+lip,arcAngle,pi-arcAngle,false);
  shape.absarc(0,0,clearRadius,pi-arcAngle,arcAngle,true);
  shape.closePath();
  const cover=new T.ExtrudeGeometry(shape,{depth:.345,curveSegments:29,bevelEnabled:false});
  const edge=new T.TorusGeometry(.641,.008,6,38,pi-2*arcAngle).rotateZ(arcAngle);
  for(const s of [-1,1]){
    let last=-5.825;
    function deck(lo,hi){
      const f=.5*(lo+hi),l=hi-lo;
      box(p,f,9.265,s*.722,l,.052,.36,K);
      box(p,f,9.247,s*.893,l,.041,.034,0xf3db9a,brass);
      for(let n=lo+.053;n<hi-.015;n+=.159)orb(p,n,9.255,s*.916,.013,0x9a948b,polished);
    }
    for(const x of drivers){
      deck(last,x-.487);last=x+.487;
      part(p,cover,x,axisY,s>0?.551:-.896,1,1,1,0x1d3533,enamel);
      part(p,edge,x,axisY,s*.902,1,1,1,W,brass);
    }
    deck(last,.365);
  }
  along(-2.75,9.95,0,.663,3.34,G,enamel);along(-.72,9.95,0,.68,1.13,K,enamel);
  for(const x of [-.22,-1.18,-1.98,-2.72,-3.47,-4.08]){trim(x,9.95,0,.688,.042);if(x<-1.5)trim(x-.067,9.95,0,.678,.014)}
  along(-.12,9.95,0,.64,.13,I);trim(-.048,9.95,0,.605,.045);along(-.015,9.95,0,.567,.064,K);
  for(let i=0;i<28;i++){
    const a=tau*i/28,y=9.89+.367*cos(a),z=.367*sin(a);
    ell(.073,y,z,.075,.099,.092,i%2?0x216746:0x0f492e);
    if(i%2===0)orb(p,.148,y,z,.033,i%6?R:yellow,i%6?enamel:lit)
  }
  // Rivets in the smokebox door, feed pipes and the raised central latch.
  for(let i=0;i<36;i++){
    const a=i*tau/36;
    along(.027,9.95+.523*cos(a),.523*sin(a),.021,.046,0xb1a182,polished);
  }
  for(const s of [-1,1]){
    tube(p,-.34,9.32,.714*s,.032,.44,0xb5a279,brass);
    along(-2.92,9.404,.709*s,.039,2.474,0x6b7778,polished);
    along(-3.41,9.545,.707*s,.023,1.63,0xc6b88b,brass);
    for(let j=0;j<10;j++){
      const d=-2.47-.156*j;
      tube(p,d,9.069,s*.727,.013,.22,0x879195,polished);
    }
    for(const b of [-1,1]){
      along(-1.23+b*.333,8.892,s*1.022,.212,.04,0xbbb5ac,polished);
    }
  }
  for(const s of [-1,1])ell(.17,9.518,.097*s,.049,.075,.108,R,enamel);
  orb(p,.208,9.52,0,.056,gold);trim(.071,9.9,0,.146,.12);along(.144,9.9,0,.11,.045,L);
  along(-.047,10.585,0,.211,.45,K);trim(.16,10.585,0,.197,.104);along(.226,10.585,0,.17,.051,0xffcb80,lit);
  for(const r of [.177,.191])part(p,seal,.244,10.585,0,r,r,r,W,brass);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    along(.248,10.585+.184*Math.sin(a),.184*Math.cos(a),.012,.031,0x45392d);
  }
  for(const s of [-1,1]){
    tube(p,-.022,10.562,s*.221,.027,.184,0x3a3229);
    box(p,-.016,10.742,s*.201,.452,.034,.075,K)
  }
  glow(p,.28,10.585,0,3.1,0xffae4a);glow(p,.31,10.585,0,1.1,0xffd09a);
  // A tapered scattering volume ends on the illuminated track, with no opaque cone walls.
  const beam=mesh(p,new T.CylinderGeometry(.125,1.38,10.9,36,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
    vertexShader:`varying float f;varying vec3 v,n;void main(){
      f=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float f;varying vec3 v,n;
      void main(){float r=abs(dot(normalize(n),normalize(v)));
      gl_FragColor=vec4(1.,.646,.297,.073*pow(f,2.15)*smoothstep(0.,.69,r));}`
  }),5.57,9.327,0);beam.rotation.z=half-.234;
  tube(p,-.75,10.58,0,.295,.145,K);tube(p,-.75,10.841,0,.193,.538,K,enamel);
  part(p,new T.CylinderGeometry(.341,.193,.201,28),-.75,11.059,0,1,1,1,K,enamel);tube(p,-.75,11.2,0,.348,.121,K);tube(p,-.75,11.255,0,.36,.049,W,brass);
  for(const x of [-2.22,-3.16]){tube(p,x,10.657,0,.224,.318,G,enamel);ell(x,10.806,0,.224,.138,.224,W,brass);tube(p,x,10.59,0,.245,.058,W,brass)}
  box(p,.27,8.925,0,.228,.285,1.96,R,enamel);box(p,.59,8.421,0,.123,.095,1.89,K);
  for(let i=-6;i<=6;i++)box(p,.44,8.604,.141*i,.51,.051,.053,R,matte,-.88);
  for(const s of [-1,1]){
    const y=8.892,z=s*1.022;
    along(-.882,y,z,.193,.024,0x252729,matte);
    along(-.849,y,z,.088,.051,0x8b8678,brass);
    for(let j=0;j<10;j++){
      const a=tau*j/10;
      along(-.859,y+.155*Math.sin(a),z+.155*Math.cos(a),.019,.029,0xa4a097,polished);
    }
    // Buffer beam coupler, sand lines, steps and the boiler-front supports.
    if(s>0)along(.273,8.913,0,.108,.287,K,matte);
    tube(p,-1.887,9.059,s*.778,.037,.276,I,polished);
    for(let j=0;j<5;j++){
      const x=-.24-j*.32;
      box(p,x,9.247,s*.738,.177,.037,.305,0x4c4944,polished);
    }
    box(p,-.57,9.32,s*.51,.89,.079,.067,0x302a22,matte,.26);
    box(p,-.178,9.464,s*.506,.38,.065,.073,0x2a282b,matte,.81);
  }
  const canopy=new T.CylinderGeometry(1,1,1,28).rotateZ(half);
  function roof(x,y,l){
    part(p,canopy,x,y,0,l,.237,1.046,K,enamel);part(p,canopy,x,y+.076,0,l-.055,.227,1.022,white,rail.cap);
    for(const s of [-1,1]){
      box(p,x,y-.061,1.013*s,l,.087,.059,I);
      for(let j=0;j<Math.floor(l*6);j++){
        const u=(j+.5)/Math.floor(l*6),r=.041+.029*cos(j*13.72+x);
        part(p,ball,x+(u-.5)*(l-.13),y+.051,1.003*s,.098,r,.038,0xe4efff,rail.cap);
      }
    }
  }
  box(p,-5.024,9.778,0,1.611,.502,1.694,L,enamel);
  box(p,-5.024,9.389,0,1.61,.278,1.076,L,enamel);
  for(const x of [-5.794,-4.24]){
    box(p,x,10.132,0,.079,1.61,1.688,L,enamel);
    box(p,x+.052,10.535,0,.035,.576,1.315,0xffae59,rail.lining);
  }
  box(p,-5.019,10.859,0,1.679,.18,1.71,L,enamel);
  box(p,-5.19,10.338,-.33,.5,.395,.09,0x6b4227,rail.lining);
  tube(p,-5.33,10.73,.19,.071,.18,0xffe694,lit);
  // boiler washout plugs, riveted necks, hand rails and running board brackets
  for(const f of [-.238,-1.191,-2.002,-3.479,-4.082]){
    for(let j=0;j<28;j++){const a=tau*j/28;orb(p,f+.046,9.95+.682*Math.sin(a),.682*Math.cos(a),.021,0x82715c,polished)}
  }
  for(const x of [-2.16,-3.21]){
    trim(x,10.85,0,.074,.31);tube(p,x,10.914,0,.071,.145,W,brass)
  }
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const f=-.395-j*.592;
      along(f,9.771,s*.681,.027,.52,0x755333,brass);
      tube(p,f,9.628,s*.692,.024,.315,0x604733,brass);
      if(f> -1.73)box(p,f,9.17,s*.802,.083,.12,.123,K);
    }
    for(let j=0;j<4;j++)box(p,-5.767,8.563+.187*j,s*.916,.438,.037,.156,0x999689,polished);
    for(const x of [-5.982,-5.568])box(p,x,9.145,s*.95,.021,1.214,.032,0x292f2b);
  }
  box(p,-4.136,10.59,0,.058,.562,.139,K);roof(-5.04,11.036,2.036);
  for(const s of [-1,1]){
    along(.418,8.944,s*.59,.082,.23,K);along(.546,8.944,s*.59,.149,.085,I);
    tube(p,.197,9.385,s*.737,.089,.249,K);along(.254,9.407,s*.737,.065,.105,yellow,lit);glow(p,.334,9.41,s*.737,.74,gold);
    trim(-2.23,10.157,s*.677,.022,3.92);along(-2.63,9.65,s*.653,.044,3.26,0xb97840,enamel);
    along(-1.23,8.892,s*1.022,.198,.658,I,enamel);
    for(const x of [-.59,-1.32,-2.12,-2.94,-3.74])along(x,10.157,s*.678,.043,.045,0xdab278,brass);
    for(const x of drivers)wheel(x,.569,s);
    for(const x of [-1.37,-.54])wheel(x,.325,s);
    const rod=group(p,-3.55,railY+.569,s*.837);box(rod,0,0,0,2.46,.09,.063,0xa5b4bf);
    for(const dx of [-1.22,0,1.22])box(rod,dx,0,0,.165,.16,.112,gold);
    const pin=group(p,0,0,s*1.022);box(pin,.805,0,0,1.61,.079,.063,0xa5b4bf);
    const piston=group(p,0,8.892,s*1.022);box(piston,.384,0,0,.814,.055,.057,0xa5b4bf);rods.push({rod,pin,piston,s});
    const z=s*.865;
    panel(-5.026,10.383,z,1.22,.77,rail.glass,s);
    if(s>0){
      box(p,-5.021,10.325,0,1.288,.854,.024,0xbd7c3c,rail.lining);
      tube(p,-5.19,10.546,.39,.078,.183,0xffdf93,lit);
      box(p,-5.019,10.66,.32,.92,.034,.136,0x422b1b);
    }
    for(const x of [-5.723,-4.327])box(p,x,10.33,z,.168,.949,.061,L,enamel);
    for(const x of [-5.537,-5.123,-4.824])box(p,x,10.357,-s*.443,.071,.66,.057,0x39251f,matte);
    for(const x of [-5.63,-5.029,-4.429])box(p,x,10.307,z+s*.047,.058,.919,.043,K);
    for(const h of [9.338,9.85,10.82])box(p,-5.026,h,z+s*.053,1.603,.038,.041,gold);
    glow(p,-5.026,10.35,z+s*.09,1.86,0xff9943);panel(-5.026,9.597,z+s*.025,.81,.294,no,s)
  }
  p=body(-7.58,1.818,'Coal tender');
  box(p,-7.58,8.955,0,3.02,.28,1.052,K);box(p,-7.58,9.077,0,3.05,.05,1.7,K);box(p,-7.58,9.694,0,2.978,1.214,1.72,G,enamel);
  box(p,-7.58,10.33,0,3.06,.111,1.775,K);box(p,-7.58,10.397,0,3.01,.058,1.778,white,rail.cap);box(p,-5.97,8.847,0,.784,.171,.54,K);
  for(let i=0;i<48;i++){const u=sin(i*12.2),v=cos(i*2.45);ell(-7.29+u*.8,10.47+.12*(1-u*u),v*.5,.278,.156,.196,K)}
  function bogie(x,d){
    for(const s of [-1,1]){
      wheel(x-d,.359,s);wheel(x+d,.359,s);
      box(p,x,8.694,s*.817,d*2+.324,.126,.096,0x2b3435);
      for(const j of [-1,1]){
        const u=x+j*d;
        box(p,u,8.666,s*.827,.188,.199,.113,I);
        tube(p,u,8.668,s*.892,.064,.04,0x898480,polished,half);
        for(let f=0;f<3;f++)box(p,u,8.789+.026*f,s*.773,.563-.085*f,.02,.064,I);
      }
    }
  }
  bogie(-7.58,.909);
  for(const s of [-1,1]){panel(-7.58,9.711,s*.87,1.93,.496,badge,s);for(const y of [9.23,10.171])box(p,-7.58,y,s*.87,2.926,.047,.038,gold)}
  // Open-sided compartment frames with an actual cabin, seats, lamps and reflective panes.
  for(let i=0;i<5;i++){
    const x=-12.931-i*7.483,c=i%2?0x143b37:0x641e23;
    p=body(x,4.736,'Coach '+(i+1));
    box(p,x+3.743,8.836,0,.858,.152,.502,K);
    if(i)for(let j=0;j<6;j++)box(p,x+3.528+j*.078,9.923,0,.09,1.72+((j%2)*.063),1.16+(j%2)*.067,K);
    box(p,x,8.989,0,7.098,.286,.997,K);box(p,x,9.071,0,7.086,.062,1.736,K);box(p,x,9.395,0,7.04,.603,1.796,c,enamel);
    box(p,x,10.762,0,7.04,.273,1.798,c,enamel);
    box(p,x,10.851,0,6.86,.083,1.559,0x733d21,rail.lining);
    box(p,x,8.708,0,2.41,.361,1.23,I);roof(x,10.982,7.175);
    for(const dx of [-2.368,2.368]){
      const saved=p,t=group(train);
      trucks.push({root:t,center:x+dx});
      p=group(t,-x-dx,0,0);bogie(x+dx,.468);p=saved;
    }
    for(const s of [-1,1]){
      box(p,x+s*3.447,10.161,0,.138,1.292,1.788,c,enamel);
      const z=s*.907;
      panel(x,10.161,z,5.728,.908,rail.glass,s);
      for(const h of [9.196,9.537,9.665,10.692,10.842])box(p,x,h,z+s*.018,6.997,.021,.037,0xefcb7a,brass);
      for(const dx of [-3.154,3.154]){
        box(p,x+dx,10.033,z,.592,1.548,.051,0x401e19,enamel);
        box(p,x+dx,10.179,z+s*.038,.369,.706,.038,0xe0a252,rail.lining);
        box(p,x+dx,8.947,z,.688,.047,.19,0x84796d,polished);
        box(p,x+dx+.217,9.901,z+s*.044,.027,.26,.059,W,brass);
      }
      for(let j=0;j<=8;j++){
        const cx=x+(j-4)*.716;
        box(p,cx,10.167,z,.077,.991,.095,0x351911,enamel);
        box(p,cx,10.167,z+s*.052,.033,.978,.012,0xb58c47,brass);
        if(j===8)continue;
        box(p,cx+.36,10.511,z+s*.04,.692,.035,.035,0x603d25,brass);
        box(p,cx+.36,9.699,z+s*.041,.69,.029,.058,0xb5a37a,brass);
        for(const k of [-1,1]){
          const width=.07+.095*(.5+.5*cos(i*1.34+j*7.7+k*2.1+s));
          box(p,cx+.36+k*(.326-width*.5),10.164,s*.779,width,.876,.051,0x663120,rail.lining);
        }
        const dim=(i*3+j+(s+1))%7===0;
        if(s>0){
          const wall=dim?0x714026:[0xd28a4c,0xebae67,0xd79351,0xa46d43][(i*7+j*3)%4];
          box(p,cx+.36,10.171,0,.712,.984,.032,wall,dim?rail.lining:rail.cabin);
          box(p,cx+.36,10.443,0,.72,.033,.169,0x9f6135,rail.lining);
          box(p,cx+.36,9.917,0,.72,.03,.092,0x59311a,rail.lining);
          box(p,cx+.085,10.22,0,.049,.95,.098,0x674326,rail.lining);
          if((i+j)%3!==1){
            box(p,cx+.48,10.235,0,.286,.209,.066,0x8d6035,rail.lining);
            box(p,cx+.48,10.235,0,.237,.168,.078,0x634b39,rail.lining);
          }
        }
        if(!dim)glow(p,cx+.358,10.226,z+s*.072,1.12,0xe29952);
        if((j+i)%3===1){
          box(p,cx+.237,10.36,s*.705,.228,.526,.065,0x90502d,rail.lining);
          box(p,cx+.237,10.105,s*.75,.266,.034,.048,0x3a271e);
        }
      }
      if(i===4){
        along(x-3.568,9.601,.686*s,.078,.093,0xff4025,lit);
        glow(p,x-3.63,9.601,.686*s,1.368,0xff4025);
      }
    }
    for(let j=0;j<8;j++){
      const cx=x+(j-3.5)*.716;
      for(const side of [-1,1]){
        box(p,cx+.228,9.783,side*.473,.088,.38,.295,0x38231a,rail.lining);
        box(p,cx+.228,9.964,side*.473,.122,.062,.29,0x895839,rail.lining);
        box(p,cx,10.646,side*.46,.018,.365,.018,W,brass);
        ell(cx,10.465,side*.46,.105,.048,.097,0xffd28d,lit);
      }
    }
  }
  function advance(s,distance){
    for(const {root,center,halfBase} of frames){
      const pose=poseAt(s+center,halfBase);
      root.position.set(pose.x,0,pose.z);root.rotation.y=pose.yaw;
    }
    for(const {root,center} of trucks){
      const q=line(s+center);
      root.position.set(q.x,0,q.z);root.rotation.y=q.yaw;
    }
    const phase=s=>(s===1?0:half)-distance/.569;
    for(const [w,side,r] of wheels)w.rotation.z=(side===1?0:half)-distance/r;
    for(const {rod,pin,piston,s} of rods){
      const a=phase(s),x=-3.55+.258*cos(a),y=railY+.569+.258*sin(a);
      rod.position.x=pin.position.x=x;rod.position.y=pin.position.y=y;
      const v=piston.position.y-y;pin.rotation.z=Math.asin(v/1.61);piston.position.x=x+Math.sqrt(1.61*1.61-v*v)
    }
  }
  return {anchor:engine,advance};
}
