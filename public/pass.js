import {spruceGeometry} from './rail-horizon.js';
import {line} from './viaduct.js';
// Close the visible ends of the line in two rock cuttings. Trains enter the
// tunnel bore before either end of the simulation is wrapped.
export function cutting(T,village,rail,kit){
  const {box,mesh,glow,pi,part}=kit;
  const fir=spruceGeometry(T,false),foliage=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const p=new T.Group();p.name='Rail approaches';village.add(p);
  const bore=new T.MeshBasicMaterial({color:0x060911,side:T.DoubleSide});
  const rand=x=>{const u=Math.sin(x*374.927+1.173)*4131.387;return u-Math.floor(u)};
  const point=(s,y,d)=>{const a=line(s,d);return [a.x,y,a.z]};
  for(const side of [-1,1]){
    const idx=side*47.5,junction=line(idx);
    const origin=new T.Group();
    origin.position.set(junction.x,0,junction.z);origin.rotation.y=junction.yaw;
    p.add(origin);
    const arch=new T.Shape();
    arch.moveTo(-3.5,7.65);arch.lineTo(-1.765,7.65);arch.lineTo(-1.765,10.46);
    arch.absarc(0,10.46,1.765,pi,0,true);
    arch.lineTo(1.765,7.65);arch.lineTo(3.5,7.65);
    arch.lineTo(3.5,13.31);arch.lineTo(-3.5,13.31);arch.closePath();
    const port=mesh(origin,new T.ExtrudeGeometry(arch,{depth:1.15,bevelEnabled:false,curveSegments:20}),rail.stone);
    port.rotation.y=side*pi/2;
    box(origin,side*.38,13.359,0,1.38,.22,7.28,0x999087,rail.dressed);
    box(origin,side*.38,13.521,0,1.42,.18,7.32,0xd4e0ed,rail.snow);
    box(origin,side*8,10.43,0,.15,5.56,4.16,0xffffff,bore);
    for(const z of [-1,1]){
      box(origin,side*5,10.36,z*1.84,9.82,4.43,.176,0xffffff,bore);
      box(origin,0,9.29,z*1.959,.29,2.37,.37,0xaea18f,rail.dressed);
      box(origin,-side*.11,10.27,z*2.54,.15,.42,.18,0xffb257,rail.lamp);
      glow(origin,-side*.29,10.22,z*2.54,2,0xff9d47);
    }
    for(let j=0;j<21;j++){
      const a=pi*(j+.5)/21;
      box(origin,0,10.46+1.935*Math.sin(a),1.935*Math.cos(a),.28,.275,.393,0xbfb4a1,rail.dressed,0,-a);
    }
    const cliff=[],cols=[],ix=[],nx=52,nz=69;
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const ds=Math.max(0,i-4)*.79,dt=(j-nz*.5)*1.31,r=Math.abs(dt);
      const front=47.61+Math.max(0,4-r)*.23+Math.min(1,Math.max(0,(r-3)*.38))*(1.1*Math.sin(dt*.43)+1.78*Math.cos(dt*.27)-3.87);
      const apron=Math.min(1,Math.max(0,(r-2.3)*.56));
      const s=side*(front+ds-apron*(Math.max(0,4-i))*(1.16+.52*rand(j)));
      const h=13.55+Math.min(1.6,ds*.174)*(6.3+Math.sin(dt*.277+side)*3.1+3*rand(i*311+j))
        +Math.min(1,r*.179)*1.29*rand(j-13*i)+.14*ds;
      const low=(i<4&&r>2.63)?(-.41+3.59*i+rand(j+i)*.52):h;
      const pt=point(s,low,dt);
      cliff.push(...pt);const a=(i<4?.079:.13)+.15*rand(i+12*j);cols.push(a*.76,a*.82,a);
      if(i<=14&&i>=2&&j>4&&j<nz-4&&r>3.74&&rand(j*103+i*91)<.31){
        const h=2.71+rand(i*237+j)*4.74;
        part(p,fir,pt[0],pt[1]-.55,pt[2],h*1.21,h,h*1.21,0x99a6ae,foliage,0,rand(i+j)*Math.PI*2);
      }
      if(i&&j&&!(i<5&&Math.abs(dt-.65)<2.5)){
        const k=i*(nz+1)+j;ix.push(k-nz-2,k-1,k,k-nz-2,k,k-nz-1);
      }

    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(cliff,3));geom.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    geom.setIndex(ix);geom.computeVertexNormals();mesh(p,geom,rail.cliff);
    for(let j=0;j<32;j++){
      const s=(35+rand(j*72+5)*10)*side,d=(4.12+rand(j*27+4)*5.77)*(j%2?-1:1);
      const a=line(s,d),h=3.4+rand(j+45)*5.52;
      part(p,fir,a.x,1.024,a.z,h*1.18,h,h*1.18,0xc2d1e0,foliage,0,rand(j*53)*Math.PI);
    }
    // Frozen moraine rises to the track bed before the portal.
    for(let k=0;k<10;k++){
      const s=side*(42+.68*k),a=line(s);
      const h=3.95+.427*k;
      box(p,a.x,h*.5,a.z,1.5,h,4.37,0x675f52,rail.stone,0,0,a.yaw);
      box(p,a.x,h,a.z,1.55,.185,4.43,0xe8ebea,rail.snow,0,0,a.yaw)
    }
  }
}
