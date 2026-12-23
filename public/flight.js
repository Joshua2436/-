import {line,locationAt} from './viaduct.js';

// Cubic interpolant with continuous velocity and acceleration. The first and
// last velocities are prescribed (at rest for a stationary physical camera).
function curve(keys,left=[],right=[]){
  const n=keys.length,last=n-1;
  const second=keys.map(k=>k.slice(1).fill(0));
  const upper=new Float64Array(n);
  for(let i=0;i<n;i++){
    const a=keys[i],p=keys[i-1],q=keys[i+1],l=p?a[0]-p[0]:0,h=q?q[0]-a[0]:0;
    const pivot=2*(l+h)-(i?l*upper[i-1]:0);
    upper[i]=h/pivot;
    for(let j=0;j<second[i].length;j++){
      const back=p?(a[j+1]-p[j+1])/l:(left[j]||0);
      const forward=q?(q[j+1]-a[j+1])/h:(right[j]||0);
      second[i][j]=(6*(forward-back)-(i?l*second[i-1][j]:0))/pivot;
    }
  }
  for(let i=n-2;i>=0;i--)for(let j=0;j<second[i].length;j++)second[i][j]-=upper[i]*second[i+1][j];
  return t=>{
    if(t<=keys[0][0])return keys[0].slice(1);
    if(t>=keys[last][0])return keys[last].slice(1);
    let i=0;
    while(keys[i+1][0]<t)i++;
    const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=(t-a[0])/h,v=1-u;
    return second[i].map((m,j)=>v*a[j+1]+u*b[j+1]+h*h/6*((v*v*v-v)*m+(u*u*u-u)*second[i+1][j]));
  };
}
const rad=Math.PI/180;
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,u)=>a+(b-a)*u;
function smooth(u){u=clamp(u);return u*u*u*(10+u*(-15+6*u))}
const windowed=(x,a,b)=>smooth((x-a)/(b-a));
const position=curve([
  [0,0,9.582,34.358],[.62,-.008,9.597,34.429],[1.46,-.116,9.693,34.87],
  [2.54,-.345,9.856,35.38],[3.68,-.49,9.99,35.69],[4.45,-.462,10.09,35.64],
  [5.51,-.263,10.33,34.87],[6.73,-.041,10.438,33.395],[7.55,.068,10.451,32.003],
  [8.26,-.144,10.88,30.31],[9.5,-1.49,12.75,26.66],[10.68,-3.05,15.03,23.75],
  [11.8,-3.68,16.29,21],[13.4,.4,14.15,13.38],[15.2,9.6,11.92,8.52],
  [16.6,12.72,11.04,8.83],[18.15,16.83,10.52,7.28],[19.8,21.03,11.71,9.7],
  [21.7,23.23,13.05,16.55],[24.5,20.02,15.44,21.2],[27.2,15.72,14.87,24.1],
  [30.6,13.7,14.35,24.95]
],[],[-.49,-.1,.18]);
// Lens orientation has its own spline. Interpolating two nearly coincident
// positions as the camera passes above the globe would cause a whip-pan.
// [seconds, yaw, pitch, vertical fov, metres to the plane of interest]
const angles=curve([
  [0,0,-5.76,89,.358],[.62,1.05,-5.66,81,.43],[1.46,7.57,-9.06,59,.89],
  [2.54,14.04,-11.99,48.7,1.45],[3.68,16.17,-13.98,46,1.81],
  [4.45,15.31,-16.05,46.6,1.78],[5.24,12.38,-17.68,48,1.54],
  [5.83,8.64,-13.22,49.5,1.72],[6.66,2.46,-4.22,51.1,2.73],
  [7.66,-.69,.67,52,5.6],[8.23,-.91,-.4,52.6,9.18],[9.5,-1.92,-8.22,52.6,16.9],
  [10.68,-4.16,-14.03,49.7,22.8],[11.8,-8.13,-17.84,48,23.18],
  [13.4,-23.35,-17.03,48,16.02],[15.2,-45.07,-11.07,48,11.98],
  [16.6,-36.06,-6.73,48,10.08],[18.15,-34.56,-5.06,48,7.49],
  [19.8,-16.75,-13.27,48,8.84],[21.7,-4.43,-11.49,48.13,16.12],
  [24.5,-23.96,-14.34,50,23.94],[27.2,-30.15,-10.79,51.85,28.37],
  [30.6,-30.59,-9.46,52,29.38]
],[],[.036,.24,0,.33]);

// The lens follows the train on its visible run. Once it leaves through the
// cutting, we lift over the valley and find the opposite portal before re-entry.
// Both edges of the 208 m timetable have the same pose and velocity.
const pursuit=curve([
  [-79,-5.5,17,24.4,-8,8.7,0],[-54,-14,16,19,-22,9,0],
  [-38,-24.5,13.43,12.6,-32,9.5,-2.6],[-31,-26.25,11.98,7.38,-32.3,9.89,-2.58],
  [-26,-21.65,11.34,5.44,-28.04,9.9,-2.56],
  [0,4.36,11.28,7.55,-2.09,9.9,-.26],[24,28.18,11.71,9.08,21.92,9.9,1.5],
  [30,32.17,12.95,11.53,27.23,9.73,1.22],[39,32.15,15.32,15.56,30.57,9.3,1.08],
  [54,26.9,17,19.18,25.7,9.1,1],[79,16.2,17.11,22.6,12.4,8.3,0],
  [104,5.21,15.38,24.3,1.31,8.48,0],[129,-5.5,17,24.4,-8,8.7,0]
],[-.46,.036,-.034,-.45,.01,0],[-.46,.036,-.034,-.45,.01,0]);

export function flight(T){
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let mode=0,blend,returning,lastPose,previous=0,aspect=1.7778;
  let frameHeight=1,offset=0,formatChange=null,requested=aspect;
  function resize(ratio,frame){
    if(lastPose&&Math.abs(ratio-requested)>.015){formatChange={from:aspect,start:previous}}
    requested=ratio;
    if(!formatChange)aspect=ratio;
    // The source WebGL tree sits on a centred 16:9 canvas on desktop, with
    // a different crop and safe area on phones. Keep the optical axis on it.
    frameHeight=frame?.height>0?frame.height/innerHeight:Math.min(1,aspect*1.46);
    offset=frame?.height>0?1-2*(frame.top+frame.height*.5)/innerHeight:0;
  }
  const narrow=()=>windowed(1.18-aspect,0,.73);
  function route(t){
    const mobile=narrow();
    const eye=V(...position(t));
    let [yaw,pitch,fov,distance]=angles(t);
    if(t>30.6){
      const dt=t-30.6;
      eye.x-=.49*Math.sin(dt*.112)/.112;
      eye.y-=.10*Math.sin(dt*.18)/.18;
      eye.z+=.18*Math.sin(dt*.162)/.162;
      yaw+=.036*Math.sin(dt*.177)/.177;
      pitch+=.24*Math.sin(dt*.18)/.18;
      distance+=.33*Math.sin(dt*.15)/.15;
    }
    const ahead=V(Math.sin(yaw*rad)*Math.cos(pitch*rad),Math.sin(pitch*rad),-Math.cos(yaw*rad)*Math.cos(pitch*rad));
    const target=eye.clone().addScaledVector(ahead,distance);
    const entry=1-windowed(t,.23,1.88);
    fov=mix(fov,2*Math.atan(Math.tan(fov*rad*.5)/Math.max(.33,frameHeight))/rad,entry);
    if(mobile){
      const lift=windowed(t,7.7,14.6);
      const close=windowed(t,10,15.2)*(1-windowed(t,21,27.4));
      const extra=clamp((.47-aspect)*8);
      const pull=mobile*windowed(t,.24,2.57)*(1-windowed(t,4.06,6.48));
      eye.addScaledVector(ahead,-pull*(.54+.3*extra+.39*windowed(t,1.73,3.85)));
      target.x-=.138*pull*windowed(t,1.4,3.22);
      // Skim the left casement on a narrow screen so its near edge, the
      // distant rooftops and the bridge remain in separate depth planes.
      const slip=mobile*windowed(t,4.15,6.89)*(1-windowed(t,7.4,10.54));
      eye.x-=.91*slip;target.x-=1.088*slip;
      eye.z+=mobile*lift*(3.44+close*(2.49+2.1*extra));
      eye.x+=mobile*close*1.69;
      eye.y+=mobile*close*1.48;
      // In portrait lead the front lamp by framing the boiler, leaving space
      // for both buffers and the driver's cab as the track turns.
      const framing=mobile*windowed(t,8.46,12.15)*(1-windowed(t,21.48,26.24));
      const engine=line(locationAt(t)-1.88);
      target.lerp(V(engine.x,9.57,engine.z),framing);
      target.y-=mobile*.95*lift*(1-close);
      fov+=mobile*(1-entry)*(15.4+2.9*windowed(t,6.3,10.2));
    }
    return {eye,target,fov,shift:entry*offset};
  }
  function shot(t){
    const m=narrow();
    if(mode===1)return {eye:V(-6.7*Math.sin(t*.13),17.4+1.3*Math.cos(t*.18),26+m*3),
      target:V(0,8.4,0),fov:47+m*18,shift:0};
    if(mode===2){
      const s=locationAt(t),follow=windowed(s,-35,-21)*(1-windowed(s,23,33));
      const [x,y,z,a,b,c]=pursuit(s);
      const car=line(s-1.92),track=line(s);
      const eye=V(x,y,z).lerp(V(track.x+4.31,11.2+.27*Math.sin(s*.124),track.z+7.36),follow);
      const target=V(a,b,c).lerp(V(car.x,9.87,car.z),follow);
      eye.z+=m*(5.9+2.1*clamp((.47-aspect)*8));
      eye.y+=m*1.33;eye.x+=m*follow*1.33;target.y-=m*.22;
      return {eye,target,fov:46.5+m*17.8+4*(1-follow),shift:0};
    }
    if(mode===3)return {eye:V(1.34*Math.sin(.2*t),1.15+.32*Math.sin(.5*t),13.8+m*2.55),
      target:V(0,6.3,0),fov:54+m*12,shift:0};
    return route(t);
  }
  function join(pose,to,t){
    const span=Math.min(6.2,2.27+.115*pose.eye.distanceTo(to.eye));
    return {pose,start:t,span};
  }
  // Interpolate unit viewing directions. Raw look-at positions can be very
  // different distances from the lens. Decay the incoming velocity smoothly.
  function transition(move,b,t){
    const {pose:a,start,span}=move,age=Math.max(0,t-start);
    const u=clamp(age/span),k=smooth(u),carry=age*(1-u)**3*(1+3*u);
    const eye=a.eye.clone().lerp(b.eye,k);
    if(a.velocity)eye.addScaledVector(a.velocity,carry);
    const from=a.target.clone().sub(a.eye),to=b.target.clone().sub(b.eye);
    const range=mix(from.length(),to.length(),k);
    const forward=from.normalize().lerp(to.normalize(),k);
    if(a.turn)forward.addScaledVector(a.turn,carry);
    const arc=4*k*(1-k);
    // Raise the crossing camera before it leaves the clear river channel.
    // Protect both directions, including an interrupted descent.
    const high=windowed(Math.abs(a.eye.x-b.eye.x),2,15);
    const low=1-windowed(Math.min(a.eye.y,b.eye.y),2,11);
    eye.y+=arc*(.58+high*2.45+low*(3.4+high*1.98));
    forward.y-=arc*(.047+.051*high+.096*low);
    const target=eye.clone().addScaledVector(forward.normalize(),range);
    return {eye,target,fov:mix(a.fov,b.fov,k)+(a.zoom||0)*carry,shift:mix(a.shift,b.shift,k)};
  }
  function flyBack(t){
    if(returning||!lastPose)return;
    const direct=mode===0&&t<=10.8;
    const lead=direct?Math.min(.57,.08+t*.46):0;
    const key=direct?t+lead*.5:10.8;
    const approach=direct?null:join(lastPose,route(key),t);
    const start=t+(approach?approach.span:lead);
    returning={start,key,lead,approach,duration:Math.max(.58,key*.87)};
    return start+returning.duration;
  }
  function poseAt(t){
    if(returning){
      const {start,key,lead,approach,duration}=returning;
      if(t<start){
        if(approach)return transition(approach,route(key),t);
        const u=clamp(1+(t-start)/lead);
        // Brake on the outbound track, then reverse at zero velocity.
        return route(key-lead*(.5-u+u*u*u-.5*u*u*u*u));
      }
      const u=clamp((t-start)/duration),edge=.16;
      const ramp=v=>v*v*v*(1-.5*v);
      const f=u<edge?edge*ramp(u/edge):u>1-edge?1-edge-edge*ramp((1-u)/edge):u-.5*edge;
      return route(key*(1-f/(1-edge)));
    }
    const b=shot(t);
    if(!blend)return b;
    if(t>=blend.start+blend.span){blend=null;return b}
    return transition(blend,b,t);
  }
  return {resize,flyBack,
    view(n,t){
      if(!n){blend=lastPose=returning=formatChange=null;mode=0;previous=0;aspect=requested;return}
      if(returning)return;
      if(mode===n||!lastPose)return;
      mode=n;blend=join(lastPose,shot(t),t);
    },
    sample(t){
      if(formatChange){
        const u=clamp((t-formatChange.start)/.86);
        aspect=mix(formatChange.from,requested,smooth(u));
        if(u===1)formatChange=null;
      }
      const pose=poseAt(t),dt=t-previous;
      if(lastPose&&dt>0&&dt<.2){
        pose.velocity=pose.eye.clone().sub(lastPose.eye).divideScalar(dt).clampLength(0,11);
        pose.turn=pose.target.clone().sub(pose.eye).normalize()
          .sub(lastPose.target.clone().sub(lastPose.eye).normalize()).divideScalar(dt).clampLength(0,.8);
        pose.zoom=Math.max(-30,Math.min(30,(pose.fov-lastPose.fov)/dt));
      }
      lastPose=pose;previous=t;
      pose.done=!!returning&&t>=returning.start+returning.duration;
      return pose;
    }
  };
}
