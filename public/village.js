import {peaks,spruceGeometry} from './rail-horizon.js';
export function buildVillage({T,village:p,rail,box,tube,orb,part,mesh,pool,shade,glow,string,rand,matte,lit,masonry,brass,white,timber,yellow,gold,dark,pi,tau,cos,sin,texture}) {
  const hill=(x,z)=>.035*Math.abs(x)+Math.max(0,-z-9)*.16;
  const sides=[-1,1],pick=a=>a[Math.floor(rand()*a.length)];
  const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}), color=new T.Color();
  peaks(T,p);
  // Preserve the original lot positions, even though the backdrop no longer consumes the layout seed.
  for(let k=0;k<3*11*361*2+3*(7*22+4*8);k++)rand();
  const fir=spruceGeometry(T,true),firFar=spruceGeometry(T,false),bulb=new T.OctahedronGeometry(1);
  function tree(x,y,z,h,festive=false){
    const near=Math.abs(x)<28&&z>-22;
    part(p,near?fir:firFar,x,y,z,h,h,h,0xffffff,paint,0,rand()*tau);
    if(near){box(p,x,y+.1*h,z,.055*h,.2*h,.055*h,0x362934);shade(p,x,y+.04,z,h*.92,h*.91)}
    if(festive){
      for(let n=0;n<82;n++){
        const u=n/82,a=u*25,r=(1-u)*h*.21+.03,xx=x+r*sin(a),zz=z+r*cos(a),yy=y+(.18+.76*u)*h;
        part(p,bulb,xx,yy,zz,.048,.048,.048,n%7?0xffdd87:0xff6045,lit);
        if(n%2===0)glow(p,xx,yy,zz,.79,n%7?0xff973b:0xff3720);
      }
      for(let i=0;i<4;i++)box(p,x,y+h,z,.057,.55,.06,yellow,lit,i*pi/4);
      glow(p,x,y+h,z,2.6,0xffb844)
    }
  }
  const front=new T.PlaneGeometry(),gable=new T.BufferGeometry();
  gable.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,1,0],3));
  gable.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));gable.computeVertexNormals();
  function facade(base,floors,door,attic=false){
    const map=texture(384,attic?192:floors*192,(ctx,w,h)=>{
      const rect=(c,x,y,a,b)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)};
      rect(base,0,0,w,h);
      for(let y=0;y<h;y+=9)rect('rgba(6,10,26,.16)',0,y,w,1);
      if(!attic)for(const x of [0,110,262,w-9])rect('#281d24',x,0,9,h);
      function pane(x,y){
        const warm=rand()>.21||attic;
        if(warm){
          const g=ctx.createRadialGradient(x,y,14,x,y,92);
          g.addColorStop(0,'rgba(255,144,49,.66)');g.addColorStop(1,'rgba(255,102,17,0)');rect(g,x-92,y-92,184,184)
        }
        rect('#201724',x-37,y-44,74,88);
        const grad=ctx.createLinearGradient(0,y-38,0,y+38);
        const light=.5+.5*Math.cos(x*1.73+y*.49+base.charCodeAt(2));
        grad.addColorStop(0,warm?(light>.38?'#fff2c7':'#ffc977'):'#344562');
        grad.addColorStop(.43,warm?(light>.38?'#ffcb6e':'#ed9940'):'#202942');
        grad.addColorStop(1,warm?'#e36622':'#14172c');rect(grad,x-30,y-37,60,74);
        rect('#2c1922',x-2,y-39,4,78);rect('#35212a',x-31,y-13,62,4);rect('#35212a',x-31,y+13,62,3);
        for(let i of sides){
          rect('#263239',x+i*45-8,y-38,16,78);
          for(let j=-4;j<=4;j++)rect('#493737',x+i*45-8,y+j*8,16,2);
          rect('rgba(113,23,18,.53)',x+i*25-5,y-37,10,74)
        }
        rect('#e4f3ff',x-40,y+38,80,4);
      }
      for(let j=0;j<floors;j++){
        const y=j*192;
        if(!attic){
          rect('#251923',0,y,w,11);const shadow=ctx.createLinearGradient(0,y,0,y+46);
          shadow.addColorStop(0,'rgba(4,9,27,.62)');shadow.addColorStop(1,'rgba(10,15,38,0)');
          rect(shadow,0,y,w,46);pane(61,y+85);pane(323,y+85)
        }
        if(door&&j===floors-1){
          rect('#291b20',146,y+41,92,154);rect('#571f21',154,y+51,76,141);
          for(let k=0;k<3;k++)rect('#ffb958',159+23*k,y+58,20,39);
          ctx.lineWidth=9;ctx.strokeStyle='#154839';ctx.beginPath();ctx.arc(192,y+112,19,0,tau);ctx.stroke();rect('#e33036',182,y+92,20,9)
        }else pane(192,attic?115:y+86);
      }
    });return new T.MeshBasicMaterial({map,color:new T.Color(1.43,1.24,1.06)});
  }
  const walls=['#62423c','#463337','#624b42','#34455e','#794539','#8d755b'].map((col,i)=>{
    const n=i%3===0?1:2;
    return {n,face:facade(col,n,true),side:facade(col,n,false),peak:facade(i%2?'#4b2d2b':col,1,false,true)}
  });
  function house(x,z,w,d){
    // Keep the approaches clear where the rail curves into the hillside.
    if(z<0&&z>-8.7&&Math.abs(x)>8)z=Math.min(z,-7.32);
    const tint=new T.Color(0xfff0dd).multiplyScalar(.29+.46*(.5+.5*Math.sin(387*x+113*z)));
    const {n,face,side,peak}=pick(walls),base=hill(x,z),h=n*1.98+.33,y=base+h,frontZ=z+d/2;
    const near=Math.abs(x)<26&&z>-20,a=.7+rand()*.23,slope=Math.tan(a),ridge=y+slope*w*.5;
    box(p,x,base+h/2-.21,z,w,h+.42,d,0x715459);
    part(p,front,x,base+h/2,frontZ+.01,w,h,1,tint,face);part(p,gable,x,y,frontZ+.011,w,ridge-y,1,tint,peak);
    part(p,gable,x,y,z-d/2-.011,w,ridge-y,1,0x918493,peak,0,pi);
    for(const s of sides){
      part(p,front,x+s*(w/2+.01),base+h*.5,z,d,h,1,tint,side,0,s*pi/2);
      const offset=w*.25+.12,len=2*offset/cos(a),xx=x+s*offset,yy=ridge-slope*offset;
      box(p,xx,yy,z,len,.18,d+.62,0x502731,matte,-s*a);box(p,xx+s*.048,yy+.17,z,len+.14,.22,d+.68,0xeaf4ff,matte,-s*a);
      if(near){
        box(p,xx,yy-.035,frontZ+.34,len,.12,.085,timber,matte,-s*a);
        for(let i=1;i<=11;i++){
          const dx=offset*2*i/11,by=ridge-slope*dx-.115;
          part(p,bulb,x+s*dx,by,frontZ+.37,.045,.058,.045,i%4?0xffdb87:0xff7555,lit);if(i%2)glow(p,x+s*dx,by,frontZ+.401,.65,0xff9c38)
        }
        for(let j=0;j<n;j++)glow(p,x+s*w*.34,base+1.32+j*2,frontZ+.03,1.9,0xff9c39);
      }
    }
    const chimney=x+(rand()>.5?1:-1)*w*.23;
    box(p,chimney,ridge-.4,z-.55,.5,1.89,.57,0x995648,masonry);box(p,chimney,ridge+.5,z-.55,.62,.2,.69,0x79483b);
    box(p,chimney,ridge+.62,z-.55,.64,.1,.7,white);
    if(!near)return;
    shade(p,x,base+.05,z,w*2,d*2);glow(p,x,y+.81,frontZ+.07,1.75,0xff9d33);pool(p,x,base+.085,frontZ+.6,4.6,3.5,0xffad58);
    box(p,x,base+.13,frontZ+.22,1.25,.25,.5,0x8092af);
    if(n===2&&rand()<.73){
      box(p,x,base+2.15,frontZ+.3,w*.9,.13,.6,timber);box(p,x,base+2.83,frontZ+.57,w*.93,.09,.09,white);
      for(let i=-8;i<=8;i++)box(p,x+i*w*.055,base+2.48,frontZ+.57,.06,.68,.065,timber);
      box(p,x,base+2.71,frontZ+.6,w*.92,.14,.15,0x1b3c2d);
      for(let i=-5;i<=5;i++)part(p,bulb,x+i*w*.081,base+2.68,frontZ+.7,.068,.068,.068,i%2?0xef2124:gold,lit)
    }
  }
  box(p,0,-1.5,-19,172,2,143,0x8199bc);
  for(const s of sides)for(let j=0;j<12;j++)for(let i=0;i<9;i++){
    const Z=25-j*7.6,X=s*(8+i*6.75),x=X+(rand()-.5)*1.72,z=Z+(rand()-.5)*1.95,H=hill(x,z);
    box(p,X,H-6,Z,6.8,12,7.64,0xc2d9f3);
    if(Math.abs(Z)<4){tree(x,H,4.1,2.4+2*rand());tree(x+.8,H,-3.6,2.8+2*rand());continue}
    if(i===0&&s<0&&(j===5||j===6))continue;
    if((Z>20&&i<3)||i>6||j===11||rand()<.18){
      tree(x,H,z,3+rand()*5.2,i===0&&Z>5&&Z<20);tree(x+2,H,z-1.7,2+rand()*3.7);continue
    }
    house(x,z,3.47+rand()*.98,3.76+rand()*.8);
    if(rand()<.71)tree(x+s*2.65,H,z+1.98,2.86+rand()*3.3,i===0&&Z>4&&Z<20);
  }
  box(p,0,1.33,-42,18,7,18,0x6485af);
  for(let i=0;i<55;i++)tree(rand()*26-13,4.8,-36-rand()*9,3+rand()*5);
  for(let k=0;k<2;k++){
    const z=-11-17*k,h=hill(4.6,z)+.29;
    box(p,0,h,z,10,.36,1.77,timber);box(p,0,h+.22,z,10,.11,1.86,white);
    for(const s of sides){
      for(let i=-6;i<=6;i++)box(p,i*.78,h+.65,z+s*.83,.086,.85,.081,timber);
      box(p,0,h+1.08,z+s*.83,10,.1,.12,white);string(p,-4.8,4.8,h+1.01,z+s*.91,.41,20,.049)
    }
  }
  // Snow accumulates at the base of the piers. Blend the stepped lots into the
  // embankment only along the railway corridor and keep the water channel open.
  for(const side of sides){
    const ground=new T.PlaneGeometry(41,12.6,132,48).rotateX(-pi/2),pos=ground.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)+side*25.15,z=pos.getZ(i);
      const bank=.035*Math.abs(x)+.205+.018*cos(x*1.93+z*2.67)+.026*sin(x*3.5-z*.25);
      const w=Math.min(1,Math.max(0,(6.25-Math.abs(z))*2.7));
      const fade=Math.min(1,Math.max(0,(Math.abs(x)-4.65)*2.6));
      pos.setXYZ(i,x,(bank-.39*(1-w))*fade+.30*(1-fade),z);
    }
    ground.computeVertexNormals();mesh(p,ground,rail.bank);
  }
  const X=-8.8,Z=-13;
  box(p,X,5,Z,3.45,10,3.46,0xc4a994);box(p,X,3,Z-4,4.43,6.2,7.89,0xc9af96);
  for(const s of sides){
    box(p,X+s*1.18,7.26,Z-4.3,3.75,.32,7.48,white,matte,-s*.82);
    for(let j=0;j<4;j++){
      const z=Z-2.5-j*1.43;
      box(p,X+s*2.24,3.88,z,.09,2.52,.58,0xffbd71,lit);glow(p,X+s*2.33,4,z,2,0xffac49)
    }
    box(p,X+s*1.51,4.99,Z+1.7,.37,9.95,.48,0xf6debc);
    for(let j=0;j<3;j++)box(p,X+s*.75,3.1+j*.96,Z+1.77,.37,.91,.05,0xffd08a,lit)
  }
  for(let y of [6.21,9.65,10.03]){box(p,X,y,Z,3.91,.22,3.94,0x443142);box(p,X,y+.16,Z,4,.14,4,white)}
  tube(p,X,8,Z+1.75,1.12,.22,timber,matte,pi/2);tube(p,X,8,Z+1.88,1.03,.1,0xffffff,brass,pi/2);
  tube(p,X,8,Z+1.95,.9,.074,yellow,lit,pi/2);
  for(let i=0;i<12;i++){
    const a=i*pi/6;box(p,X-.778*sin(a),8+.778*cos(a),Z+2,.05,.146,.045,dark,lit,a)
  }
  box(p,X+.047,8.31,Z+2,.061,.72,.046,dark,lit,-.15);
  box(p,X-.22,8.1,Z+2,.087,.55,.044,dark,lit,1.13);glow(p,X,8,Z+2.03,4.3,0xffbb65);
  const spire=new T.CylinderGeometry(.001,1,1,8);
  part(p,spire,X,10.85,Z,2.58,1.52,2.58,0x193445,matte,0,pi/8);tube(p,X,11.48,Z,1.22,1.44,0x553037);
  for(let i=0;i<12;i++){
    const a=tau*i/12;box(p,X+sin(a)*1.22,11.59,Z+cos(a)*1.22,.39,.9,.06,0xffc676,lit,0,0,a)
  }
  tube(p,X,12.13,Z,1.53,.17,white);part(p,spire,X,14.54,Z,1.81,4.83,1.81,0x1d405d,matte,0,pi/8);
  orb(p,X,16.96,Z,.18,0xffffff,brass);tube(p,X,17.58,Z,.053,1.17,gold,lit);
  box(p,X,17.75,Z,.69,.082,.08,gold,lit);glow(p,X,17.75,Z+.08,1.4,gold);
  tree(-6.35,hill(6,-10),-9.77,6.15,true);
}
