'use strict';
let scene, surface, SETTINGS, orbit;
self.onmessage = ({data}) => {
  SETTINGS = data.settings;
  if (data.surface) {
    surface = data.surface;
    surface.addEventListener('webglcontextlost', () => self.postMessage('fallback'));
    scene = initialize(data);
    self.postMessage(scene ? 'ready' : 'fallback');
    return;
  }
  orbit = data.orbit;
  if (surface.width !== data.width || surface.height !== data.height || !scene.sized) {
    surface.width = data.width;
    surface.height = data.height;
    scene.resize();
    scene.sized = true;
  }
  scene.draw(data.time, data.camera, data.opening);
  self.postMessage('done');
};

function initialize({ TREE_HEIGHT, TREE_RADIUS, TREE_TAPER, particles, rings, mesh, dust, lakePoints }) {
// The star, particle tree, ribbon and ice light use one camera projection.
const cameraGLSL = `
  const float TAU = 6.28318530718;
  const float TREE_HEIGHT = ${TREE_HEIGHT.toFixed(2)};
  const float TREE_RADIUS = ${TREE_RADIUS.toFixed(2)};
  const float TREE_TAPER = ${TREE_TAPER.toFixed(2)};
  uniform float uTime;
  uniform float uRotation;
  uniform float uAspect;
  uniform float uPixels;
  uniform vec4 uViewOrientation;
  uniform vec3 uViewFrame;

  vec3 turn(vec3 position, float angle) {
    float cs = cos(angle), sn = sin(angle);
    return vec3(position.x * cs - position.z * sn, position.y, position.z * cs + position.x * sn);
  }

  float viewDepth(vec3 position) {
    return position.z * uViewOrientation.x + position.x * uViewOrientation.y;
  }

  vec3 project(vec3 position) {
    float viewX = position.x * uViewOrientation.x - position.z * uViewOrientation.y;
    float depth = viewDepth(position);
    float height = position.y - .62;
    float viewY = height * uViewOrientation.z - depth * uViewOrientation.w;
    float viewZ = depth * uViewOrientation.z + height * uViewOrientation.w;
    float scale = uViewFrame.x / (1.0 - .078 * uViewFrame.x * viewZ);
    return vec3(viewX * .50 * scale / uAspect + uViewFrame.y, viewY * .50 * scale - .318 + uViewFrame.z, scale);
  }
`;

const pointFragment = `#version 300 es
  precision highp float;
  in vec3 vColor;
  in float vKind;
  out vec4 outputColor;

  void main() {
    vec2 offset = abs(gl_PointCoord * 2.0 - 1.0);
    float distance2 = dot(offset, offset);
    float core = exp(-2.85 * distance2) * (1.0 - smoothstep(.47, 1.0, distance2));
    if (vKind > 1.5 && vKind < 2.5) {
      float arms = exp(-min(offset.x, offset.y) * 19.0) * exp(-max(offset.x, offset.y) * 2.35);
      core = exp(-8.0 * distance2) + arms * .72 * (1.0 - smoothstep(.64, 1.0, max(offset.x, offset.y)));
    }
    outputColor = vec4(vColor * core, 1.0);
  }
`;

const treeVertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec3 aOrigin;
  layout(location = 2) in vec4 aStyle;
  uniform float uGrowth;
  uniform float uOrbitMorph;
  uniform float uOrbitScale;
  uniform vec3 uOrbitPointer;
  uniform vec3 uOrbitFocus;
  uniform float uOrbitT;
  uniform float uOrbitSettle;
  uniform vec3 uDust;
  uniform vec3 uSilver;
  uniform vec3 uWhite;
  uniform vec3 uFestiveRed;
  uniform vec3 uFestiveGold;
  out vec3 vColor;
  out float vKind;
  ${cameraGLSL}

  float orbitHash(float n) { return fract(sin(n * 12.9898 + 78.233) * 43758.5453); }

  void main() {
    float seed = aStyle.z;
    float height = clamp(aPosition.y / TREE_HEIGHT, 0.0, 1.0);
    vec3 target = turn(aPosition, uRotation);
    target.xz *= 1.0 + .007 * sin(uTime * .93 + target.y * 3.1);
    float gather = 1.0;
    float opening = 1.0;
    vec3 position = target;
    if (uGrowth < 1.15) {
      float wake = uGrowth - height + (seed - .5) * .056;
      opening = smoothstep(-.029, .066, wake);
      gather = smoothstep(-.034, .096, wake);
      vec3 scattered = turn(aOrigin, uTime * .69 - gather);
      vec3 approach = target;
      approach.xz = target.xz * (1.06 + .12 * seed) + scattered.xz * .092;
      approach.y -= .043 + .138 * seed;
      position = mix(approach, target, gather);
      position.y += sin(gather * 3.14159265) * (.019 + .069 * seed);
    }
    // Orbit nebula: about a third of the tree's own particles spiral out into a tilted, three-armed disc around the tree.
    // They travel in polar coordinates (so they swirl out instead of cutting through the tree), inner stars turn faster than
    // outer ones, a few keep flowing tree -> disc, and a light pulse climbs the tree.
    float isRing = step(.64, fract(seed * 73.137));
    float streamFade = 1.0;
    float ringGlow = 0.0;
    float ringMix = 0.0;
    float ringR = 0.0;
    float ringArm = 0.0;
    float ringTw = 1.0;
    float ringInner = 0.0;
    if (uOrbitMorph > .0001 && isRing > .5) {
      float k = clamp(uOrbitMorph * 1.8 - orbitHash(seed * 19.7 + .53) * .8, 0.0, 1.0);
      k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
      float isStream = step(.80, orbitHash(seed * 23.3 + .19));
      float flow = fract(uTime * .05 + orbitHash(seed * 29.1 + .71));
      float settled = step(.999, k);
      float e = mix(k, flow, isStream * settled);
      streamFade = mix(1.0, smoothstep(.0, .14, flow) * (1.0 - smoothstep(.84, 1.0, flow)), isStream * settled);
      float rr = orbitHash(seed * 3.1 + .17);
      float inner = step(.72, orbitHash(seed * 83.3 + .19));                   // ~28%: a soft, even ring right around the tree
      float rp = mix(1.95 + 1.15 * pow(rr, .9), 2.05 + (orbitHash(seed * 89.1 + .5) + orbitHash(seed * 97.3 + .7) - 1.0) * .30, inner);
      float arm = floor(orbitHash(seed * 5.7 + .41) * 3.0);
      float onArm = step(.18, orbitHash(seed * 7.3 + .77)) * (1.0 - inner);
      float spread = orbitHash(seed * 11.9 + .29) - .5;
      float theta = arm * 2.0943951 + rp * 1.3
        + spread * mix(.46, 6.6, uOrbitSettle) * onArm + (1.0 - onArm) * (orbitHash(seed * 13.3 + .61) - .5) * 6.2831853
        + uOrbitT * .16 * pow(2.0 / rp, 1.2) + .12 * sin(uTime * .23 + seed * 6.0)
        + .10 * sin(uTime * .21 + arm * 2.1 + rp * 1.7);                      // arms sway unevenly
      float h1 = orbitHash(seed * 43.1 + .11), h2 = orbitHash(seed * 47.3 + .29), h3 = orbitHash(seed * 53.9 + .67);
      float meteor = step(.975, orbitHash(seed * 31.7 + .37));                  // a few stars run fast along the disc
      float mph = fract(uTime * .1 + orbitHash(seed * 37.1 + .83));
      theta += meteor * (uTime * .5 + mph * 2.0);
      float rs = rp * (1.0 + .035 * sin(uTime * .33 + arm * 2.0 + rp * 2.3)) * uOrbitScale;   // slow breathing
      float yOff = (orbitHash(seed * 17.1 + .83) - .5) * (.14 + .14 * rr) + sin(theta * 2.0 + uTime * .4) * .04;
      float ep = uTime * (.5 + h1 * 1.2) + h2 * 6.2831853;                         // every star drifts in a tiny loop
      float epR = .02 + .07 * h3;
      vec3 rf = vec3(cos(theta) * rs + cos(ep) * epR, yOff + sin(ep * 1.3) * epR * .7, sin(theta) * rs + sin(ep) * epR);
      float rtz = .12 + .03 * sin(uTime * .19), rcz = cos(rtz), rsz = sin(rtz);
      vec3 rq = vec3(rf.x * rcz - rf.y * rsz, rf.x * rsz + rf.y * rcz, rf.z);
      float rtx = .40 + .035 * sin(uTime * .17 + .7), rcx = cos(rtx), rsx = sin(rtx);
      vec3 drift = vec3(.13 * sin(uTime * .31 + 1.0) + .06 * sin(uTime * .77), .10 * sin(uTime * .23 + 2.0) + .05 * sin(uTime * .61 + .5), .11 * sin(uTime * .27 + 4.0) + .05 * sin(uTime * .53));
      vec3 orbitPos = vec3(rq.x, 1.48 + rq.y * rcx - rq.z * rsx, rq.y * rsx + rq.z * rcx) + drift;   // the whole disc sways left/right, forward/back, up/down
      float aT = atan(position.z, position.x), rT = length(position.xz);
      float aO = atan(orbitPos.z, orbitPos.x), rO = length(orbitPos.xz);
      float dA = mod(aO - aT + 3.14159265, 6.2831853) - 3.14159265;
      float bump = sin(e * 3.14159265);
      float ang = aT + dA * e + bump * .5;
      float rad = mix(rT, rO, e) + bump * (.10 + .25 * seed);
      position = vec3(cos(ang) * rad, mix(position.y, orbitPos.y, e) + bump * (.12 + .20 * seed), sin(ang) * rad);
      ringGlow = pow(.5 + .5 * sin(theta * 2.0 - uTime * 1.1), 6.0);
      ringMix = k;
      ringR = rp;
      ringArm = onArm;
      ringInner = inner;
      ringTw = (.55 + .8 * pow(.5 + .5 * sin(uTime * (1.2 + 2.8 * h1) + h2 * 6.2831853), 3.0)) * mix(1.0, .25 + 2.6 * sin(mph * 3.14159265), meteor);
    }

    vec3 p = project(position);
    float pointerGlow = 0.0;
    if (uOrbitPointer.z > .001 && isRing > .5) {
      // the disc parts around the pointer / fingertip like water around a hand, with a glint along the edge
      vec2 dv = (p.xy - uOrbitPointer.xy) * vec2(uAspect, 1.0);
      float dd = length(dv);
      float f = smoothstep(.30, 0.0, dd);
      f = f * f * uOrbitPointer.z * uOrbitMorph;
      vec2 dir = dd > .0001 ? dv / dd : vec2(1.0, 0.0);
      float jig = .45 + 1.1 * orbitHash(seed * 61.7 + .21);              // every grain gives way by a different amount
      p.xy += (dir * .12 + vec2(-dir.y, dir.x) * .05 * (orbitHash(seed * 67.3 + .4) - .3)) * f * jig / vec2(uAspect, 1.0);
      pointerGlow = f * (.4 + .6 * jig * .5);
    }
    float focusGlow = 0.0;
    if (uOrbitFocus.z > .001 && isRing > .5) {
      // a selected photo draws the nearby dust into a glowing halo around it
      vec2 fv = (p.xy - uOrbitFocus.xy) * vec2(uAspect, 1.0);
      float fd = length(fv);
      float fw = smoothstep(.52, .12, fd) * uOrbitFocus.z * uOrbitMorph;
      if (fw > .0005 && fd > .0001) {
        float tr = .19 + .08 * orbitHash(seed * 73.9 + .5);
        float nd = mix(fd, tr, fw * .85) + .012 * sin(uTime * 2.0 + seed * 40.0) * fw;
        float na = atan(fv.y, fv.x) + fw * .7 * sin(uTime * .9 + orbitHash(seed * 79.1 + .3) * 6.2831853);
        p.xy = uOrbitFocus.xy + vec2(cos(na), sin(na)) * nd / vec2(uAspect, 1.0);
        focusGlow = fw;
      }
    }
    gl_Position = vec4(p.xy, 0.0, 1.0);

    float depth = viewDepth(target);
    float nearSide = smoothstep(-1.05, .96, depth);
    float edge = .64 + .36 * smoothstep(-.18, .21, depth);
    float breathing = .93 + .07 * sin(uTime * 1.13 + target.y * 1.85);
    float flicker = .60 + .40 * pow(.5 + .5 * sin(seed * 127.0 + uTime * (1.22 + 4.5 * seed)), 2.0);
    float festive = step(3.5, aStyle.w);
    float mist = step(2.5, aStyle.w) - festive;
    float bulb = step(.5, aStyle.w) - step(2.5, aStyle.w);
    float sparkle = pow(.5 + .5 * sin(seed * 352.0 + uTime * (2.25 + 4.6 * seed)), 7.0);
    float light = aStyle.y * mix(.49 + .59 * nearSide, .57 + .43 * edge, bulb)
      * (.55 + .45 * gather) * mix(flicker, .39 + .91 * sparkle, bulb)
      * opening * breathing;
    float folds = sin(aPosition.y * 18.0 + 1.7 * sin(aPosition.x * 11.0 + aPosition.z * 8.0))
      * sin(aPosition.z * 7.0 + aPosition.x * 8.0 - aPosition.y * 12.0);
    float frost = smoothstep(.16, .82, folds);
    light *= mix(1.0 + .50 * frost, (.57 + .65 * frost) * gather, mist);
    light *= 1.0 + .145 * (1.0 - smoothstep(.16, .60, height)) * gather;
    light *= 1.0 + .8 * uOrbitMorph * isRing * (.45 + .55 * sparkle);
    light *= 1.0 + .8 * uOrbitMorph * ringGlow * isRing;
    light *= 1.0 + .75 * pointerGlow + 1.1 * focusGlow;
    light *= 1.0 + .6 * uOrbitMorph * (1.0 - smoothstep(.0, .13, abs(fract(uTime * .2) * 1.2 - height))) * (1.0 - isRing);
    light *= streamFade;
    light *= 1.0 - .6 * step(1.5, aStyle.w) * ringMix;
    light *= mix(1.0, mix(1.0, .55, smoothstep(2.7, 3.6, ringR)) * (.85 + .45 * (1.0 - smoothstep(1.95, 2.7, ringR))), ringMix);
    light *= mix(1.0, .70 + .50 * ringArm * (1.0 - .6 * uOrbitSettle), ringMix);
    light *= mix(1.0, ringTw, ringMix);
    light *= mix(1.0, 1.0 + .4 * ringInner, ringMix);
    float colorMix = clamp(seed * .63 + nearSide * .38, 0.0, 1.0);
    vec3 silver = mix(uDust, uSilver, colorMix);
    vec3 accent = mix(uFestiveRed, uFestiveGold, step(4.5, aStyle.w));
    float accentOn = festive * smoothstep(.66, 1.11, uGrowth);
    vColor = mix(mix(silver, uWhite, bulb), accent, accentOn) * light;
    if (ringMix > .001) {
      // one palette for the disc: warm champagne near the tree, ice blue further out
      vec3 ringCol = mix(uFestiveGold, mix(uSilver, uWhite, .45), smoothstep(1.95, 3.35, ringR));
      vColor = mix(vColor, ringCol * (1.45 * dot(vColor, vec3(.3333))), clamp(ringMix, 0.0, 1.0) * .8);
    }
    vKind = aStyle.w;
    gl_PointSize = max(.9, aStyle.x * uPixels * p.z * mix(1.07, .91 + .28 * sparkle, bulb));
    gl_PointSize *= (1.0 + .4 * uOrbitMorph * isRing) * (1.0 - .55 * step(1.5, aStyle.w) * ringMix) * (1.0 + .6 * pointerGlow + .7 * focusGlow);
  }
`;

const ringVertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec4 aRing;
  layout(location = 1) in float aSeed;
  uniform vec3 uDust;
  uniform vec3 uSilver;
  uniform float uRibbonStart;
  out vec3 vColor;
  out float vKind;
  ${cameraGLSL}

  void main() {
    float level = aRing.z;
    float theta = aRing.x + uTime * (.100 - level * .057) + level * .83;
    float ripple = sin(uTime * 1.51 - level * .88 + .55 * sin(theta * 3.0));
    float r = aRing.y + ripple * (.014 + level * .006) + sin(theta * 6.0 + level * 2.8) * .009;
    float lift = sin(theta * 3.0 + uTime * 1.1 - level * .8) * .013 + (aSeed - .5) * .028;
    vec3 position = vec3(cos(theta) * r, lift - .018, sin(theta) * r);
    vec3 p = project(position);
    gl_Position = vec4(p.xy, 0.0, 1.0);
    gl_PointSize = max(.85, aRing.w * uPixels * p.z);

    float current = pow(.5 + .5 * cos(2.0 * theta + level * 1.46 + uTime * .34 + .36 * sin(theta * 7.0)), 4.3);
    float thread = .19 + .61 * current + .24 * pow(aSeed, 7.0);
    float fade = smoothstep(uRibbonStart + .90 + level * .24, uRibbonStart + 3.65 + level * .25, uTime);
    float side = .66 + .34 * smoothstep(-.8, 1.2, viewDepth(position));
    vColor = mix(uDust, uSilver, .32 + aSeed * .60) * thread * fade * side * (.83 + .17 * ripple);
    vKind = 0.0;
  }
`;

const garlandGLSL = `
  uniform float uTurns;
  uniform float uLaunchLift;

  vec3 garland(float along, float across) {
    float h = mix(.009, .994, along);
    float angle = along * TAU * uTurns + 1.11 + uRotation * .87;
    float bend = 1.0 + .027 * sin(along * 39.0) + .013 * sin(angle * 3.0 - along * 12.0);
    float radius = (TREE_RADIUS * pow(1.0 - h, TREE_TAPER) + mix(.185, .016, along)) * bend;
    radius += across * mix(.021, .004, along);
    float halfWidth = .0065 + .026 * pow(1.0 - along, .76);
    float lift = (sin(angle + .77) * .038 + cos(along * 21.0) * .035) * (1.0 - along);
    float jump = uLaunchLift * sin(3.14159265 * clamp(along / .164, 0.0, 1.0));
    return vec3(cos(angle) * radius, TREE_HEIGHT * h + lift + jump + halfWidth * across, sin(angle) * radius);
  }

  vec3 beadLine(float along, float across) {
    float h = mix(.034, .981, along);
    float angle = along * TAU * 8.50 - .84 + uRotation;
    float scallop = pow(.5 + .5 * cos(angle * 3.0 + 1.30), 1.5);
    float radius = (TREE_RADIUS * pow(1.0 - h, TREE_TAPER) + .016) * (1.0 + .057 * sin(angle * 4.0));
    float y = TREE_HEIGHT * h - (.100 * scallop - .016 * across) * (1.0 - h);
    return vec3(cos(angle) * radius, y, sin(angle) * radius);
  }

  float frontLight(vec3 position, float along) {
    float radius = length(position.xz);
    float nearSide = viewDepth(position) / max(radius, .03);
    return mix(.30 + .70 * smoothstep(-.55, .59, nearSide), .88, smoothstep(.91, 1.0, along));
  }
`;

const garlandVertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 aRibbon;
  out float vAlong;
  out float vAcross;
  out float vNear;
  ${cameraGLSL}
  ${garlandGLSL}

  void main() {
    vec3 position = garland(aRibbon.x, aRibbon.y);
    gl_Position = vec4(project(position).xy, 0.0, 1.0);
    vAlong = aRibbon.x;
    vAcross = aRibbon.y;
    vNear = frontLight(position, aRibbon.x);
  }
`;

const garlandFragment = `#version 300 es
  precision highp float;
  in float vAlong;
  in float vAcross;
  in float vNear;
  uniform float uTime;
  uniform float uLit;
  uniform float uOrbitMorph;
  uniform vec3 uDust;
  uniform vec3 uSilver;
  uniform vec3 uWhite;
  out vec4 outputColor;

  void main() {
    float reveal = smoothstep(0.0, .009, uLit - vAlong);
    float tip = exp(-pow((uLit - vAlong) * 44.0, 2.0)) * (1.0 - smoothstep(.97, 1.02, uLit));
    float crest = vAcross + .12 + .045 * sin(vAlong * 219.0 - uTime * 2.4);
    float core = exp(-29.0 * crest * crest) * 1.04;
    float fabric = exp(-5.3 * pow(vAcross - .10, 2.0)) * .15;
    float flow = pow(.5 + .5 * cos(vAlong * 108.0 - uTime * 6.9 + sin(vAlong * 94.0)), 9.0);
    float taper = smoothstep(0.0, .019, vAlong) * (1.0 - .52 * smoothstep(.975, 1.0, vAlong));
    float light = (core + fabric) * (.88 + .13 * flow + .49 * tip)
      * vNear * reveal * taper * (1.0 - smoothstep(.73, 1.0, abs(vAcross)));
    vec3 color = mix(uSilver, uWhite, clamp(core, 0.0, 1.0));
    outputColor = vec4(mix(uDust, color, .72 + .26 * core) * light, 1.0);
  }
`;

const garlandDustVertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec4 aStyle;
  uniform float uLit;
  uniform float uOrbitMorph;
  uniform float uFlowSpeed;
  uniform vec3 uSilver;
  uniform vec3 uWhite;
  uniform vec3 uChampagne;
  out vec3 vColor;
  out float vKind;
  ${cameraGLSL}
  ${garlandGLSL}

  float visiblePart(float along) {
    return smoothstep(0.0, .019, uLit - along) * smoothstep(.003, .036, along)
      * (1.0 - smoothstep(.960, .999, along));
  }

  void drawStream() {
    float delay = aStyle.y;
    float seed = aStyle.z;
    float head = 1.0 - step(.0004, delay);
    float life = 1.0 - smoothstep(.004, .037, delay);
    float along = fract(aStyle.x + uFlowSpeed * uTime) - delay;
    float flutter = sin(seed * 125.0 + uTime * (3.0 + 3.0 * seed));
    float across = -.10 + flutter * (.05 + 11.0 * delay);
    vec3 position = garland(clamp(along, 0.0, 1.0), across);
    vec3 p = project(position);
    gl_Position = vec4(p.xy, 0.0, 1.0);
    float light = mix((.35 + .49 * seed) * life, 1.43 + .14 * flutter, head);
    vec3 tone = mix(vec3(.59, .88, 1.0), uChampagne * vec3(1.0, .93, .72), step(3.5, aStyle.w));
    float depth = mix(.22, 1.0, frontLight(position, along));
    vColor = mix(tone, uWhite, head * .23) * light * visiblePart(along) * depth;
    vKind = 0.0;
    gl_PointSize = max(.85, uPixels * p.z * mix(.93 + 2.00 * seed * life, 10.7 + .70 * flutter, head));
  }

  void main() {
    if (aStyle.w > 2.5) {
      drawStream();
      return;
    }
    float seed = aStyle.z;
    float beads = step(1.5, aStyle.w);
    float along = fract(aStyle.x + uTime * (.021 + .023 * seed) * (1.0 - beads));
    float across = aStyle.y + .09 * sin(seed * 70.0 + uTime * 2.0);
    vec3 position = beads > .5 ? beadLine(along, across) : garland(along, across);
    vec3 p = project(position);
    gl_Position = vec4(p.xy, 0.0, 1.0);
    float glimmer = pow(.5 + .5 * sin(seed * 137.0 + uTime * 2.35 + along * 12.0), 3.6);
    gl_PointSize = max(.9, uPixels * p.z * (.80 + 1.48 * seed));
    vec3 color = mix(uSilver, uChampagne, beads * (.48 + .47 * seed));
    float light = mix(.10 + .29 * glimmer, .35 + .46 * glimmer, beads);
    vColor = color * light * visiblePart(along) * frontLight(position, along);
    vKind = 0.0;
  }
`;

const lakeVertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec4 aStyle;
  layout(location = 1) in vec3 aTouch;
  uniform vec4 uStarPosition;
  uniform vec3 uSilver;
  uniform vec3 uWhite;
  out vec3 vColor;
  out float vKind;
  ${cameraGLSL}

  void main() {
    float angle = aStyle.x;
    float seed = aStyle.w;
    float age = uTime - aTouch.z;
    vec3 world;
    float glow;
    float size;
    if (aStyle.z > 1.5) {
      // A quiet scatter of reflected light on the surface directly beneath the star.
      float depth = aStyle.y;
      float height = uStarPosition.y;
      vec2 footprint = vec2(.075 + height * .27, .23 + height * .43);
      vec2 offset = vec2(cos(angle), sin(angle)) * footprint * depth;
      world = vec3(uStarPosition.x + offset.x, .008 + seed * .006, uStarPosition.z + offset.y);
      float sparkle = .74 + .26 * sin(uTime * 4.5 + 93.0 * seed);
      glow = .29 * uStarPosition.w * (1.0 - smoothstep(.12, .77, height))
        * (1.0 - smoothstep(.09, 1.0, depth)) * (.20 + .80 * seed) * sparkle;
      size = .90 + 1.78 * seed;
    } else {
      float wave = clamp(age / .76, 0.0, 1.0);
      float radius = .032 + .71 * sqrt(wave) + aStyle.y;
      radius += .022 * sin(angle * 5.0 + seed * 1.85) * wave - aStyle.z * (.024 + .062 * wave);
      world = vec3(aTouch.x + cos(angle) * radius, .011 + seed * .012, aTouch.y + sin(angle) * radius);
      glow = step(0.0, age) * (.28 + .72 * smoothstep(0.0, .061, age)) * (1.0 - smoothstep(.14, .76, age));
      glow *= (.36 + .43 * seed) * (1.0 - .57 * aStyle.z) * (.79 + .21 * sin(angle * 4.0 + seed * 3.0));
      size = .94 + 1.40 * seed;
    }
    vec3 p = project(world);
    gl_Position = vec4(p.xy, 0.0, 1.0);
    gl_PointSize = max(.85, size * uPixels * p.z);
    vColor = mix(uSilver, uWhite, .21 + .52 * seed) * glow;
    vKind = 0.0;
  }
`;

const fullScreenVertex = `#version 300 es
  precision highp float;
  out vec2 vUv;

  void main() {
    vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    vUv = corner;
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
  }
`;

const extractFragment = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uThreshold;
  out vec4 outputColor;

  vec3 highlights(vec2 uv) {
    vec3 color = texture(uSource, uv).rgb;
    float intensity = max(max(color.r, color.g), color.b);
    return color * smoothstep(uThreshold, uThreshold + .34, intensity);
  }

  void main() {
    vec2 d = uTexel * 1.02;
    vec3 light = highlights(vUv) * .28;
    light += highlights(vUv + vec2(d.x, d.y)) * .18;
    light += highlights(vUv + vec2(d.x, -d.y)) * .18;
    light += highlights(vUv + vec2(-d.x, d.y)) * .18;
    light += highlights(vUv - d) * .18;
    outputColor = vec4(light, 1.0);
  }
`;

const blurFragment = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uSource;
  uniform vec2 uStep;
  out vec4 outputColor;

  void main() {
    vec3 light = texture(uSource, vUv).rgb * .2280;
    light += (texture(uSource, vUv + uStep * 1.41).rgb + texture(uSource, vUv - uStep * 1.41).rgb) * .2900;
    light += (texture(uSource, vUv + uStep * 3.28).rgb + texture(uSource, vUv - uStep * 3.28).rgb) * .0820;
    light += (texture(uSource, vUv + uStep * 5.30).rgb + texture(uSource, vUv - uStep * 5.30).rgb) * .0140;
    outputColor = vec4(light, 1.0);
  }
`;

const compositeFragment = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uSource;
  uniform sampler2D uBloom;
  uniform float uStrength;
  uniform float uTime;
  out vec4 outputColor;

  void main() {
    vec3 sharp = texture(uSource, vUv).rgb;
    vec3 halo = texture(uBloom, vUv).rgb * vec3(.64, .82, 1.0) * uStrength;
    vec2 center = (vUv - vec2(.50, .43)) * vec2(3.2, 2.24);
    float field = exp(-dot(center, center) * 1.85) * (.74 + .26 * smoothstep(0.0, 3.5, uTime));
    vec3 black = vec3(.009, .014, .020) * field;
    outputColor = vec4(min(black + sharp + halo, vec3(1.0)), 1.0);
  }
`;

function createProgram(gl, vertexCode, fragmentCode, uniforms) {
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const reason = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(reason);
    }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexCode);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentCode);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reason = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(reason);
  }
  const locations = Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(program, name)]));
  return { program, locations };
}

function createGeometry(gl, data, layout) {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = layout.reduce((sum, size) => sum + size, 0);
  let offset = 0;
  layout.forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    offset += size;
  });
  gl.bindVertexArray(null);
  return { vao, count: data.length / stride };
}

function createTarget(gl, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(framebuffer);
    gl.deleteTexture(texture);
    throw new Error('Unable to create the glow framebuffer.');
  }
  return { framebuffer, texture, width, height };
}

function createWebGLScene(canvas, particles, rings) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  const common = ['uTime', 'uRotation', 'uAspect', 'uPixels', 'uViewOrientation', 'uViewFrame', 'uDust', 'uSilver', 'uWhite'];
  const tree = createProgram(gl, treeVertex, pointFragment, [...common, 'uGrowth', 'uOrbitMorph', 'uOrbitScale', 'uOrbitPointer', 'uOrbitFocus', 'uOrbitT', 'uOrbitSettle', 'uFestiveRed', 'uFestiveGold']);
  const floor = createProgram(gl, ringVertex, pointFragment, [...common, 'uRibbonStart']);
  const band = createProgram(gl, garlandVertex, garlandFragment, [...common, 'uLit', 'uOrbitMorph', 'uTurns', 'uLaunchLift']);
  const threads = createProgram(gl, garlandDustVertex, pointFragment, [...common, 'uLit', 'uOrbitMorph', 'uTurns', 'uLaunchLift', 'uChampagne', 'uFlowSpeed']);
  const lake = createProgram(gl, lakeVertex, pointFragment, [...common, 'uStarPosition']);
  const extract = createProgram(gl, fullScreenVertex, extractFragment, ['uSource', 'uTexel', 'uThreshold']);
  const blur = createProgram(gl, fullScreenVertex, blurFragment, ['uSource', 'uStep']);
  const composite = createProgram(gl, fullScreenVertex, compositeFragment, ['uSource', 'uBloom', 'uStrength', 'uTime']);
  const trees = createGeometry(gl, particles, [3, 3, 4]);
  const ringPoints = createGeometry(gl, rings, [4, 1]);
  const ribbon = createGeometry(gl, mesh, [2]);
  const ribbonDust = createGeometry(gl, dust, [4]);
  const lakeDust = createGeometry(gl, lakePoints, [4, 3]);
  const screen = gl.createVertexArray();
  let scene, glow, scratch;

  function resize() {
    for (const target of [scene, glow, scratch]) {
      if (!target) continue;
      gl.deleteFramebuffer(target.framebuffer);
      gl.deleteTexture(target.texture);
    }
    const { width, height } = canvas;
    scene = createTarget(gl, width, height);
    const glowWidth = Math.max(1, Math.round(width / 3));
    const glowHeight = Math.max(1, Math.round(height / 3));
    glow = createTarget(gl, glowWidth, glowHeight);
    scratch = createTarget(gl, glowWidth, glowHeight);
  }

  function bindTarget(target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
  }

  function bindTexture(texture, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  function drawGeometry(shader, geometry, mode, time, camera, opening) {
    const u = shader.locations;
    gl.useProgram(shader.program);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uRotation, time * SETTINGS.rotationSpeed);
    gl.uniform1f(u.uAspect, canvas.width / canvas.height);
    gl.uniform1f(u.uPixels, Math.max(.62, canvas.height / 900));
    gl.uniform4fv(u.uViewOrientation, camera.orientation);
    gl.uniform3fv(u.uViewFrame, camera.frame);
    gl.uniform3fv(u.uDust, SETTINGS.dustColor);
    gl.uniform3fv(u.uSilver, SETTINGS.silverColor);
    gl.uniform3fv(u.uWhite, SETTINGS.whiteColor);
    if (u.uChampagne) gl.uniform3fv(u.uChampagne, SETTINGS.champagneColor);
    if (u.uFestiveRed) gl.uniform3fv(u.uFestiveRed, SETTINGS.festiveRed);
    if (u.uFestiveGold) gl.uniform3fv(u.uFestiveGold, SETTINGS.festiveGold);
    if (u.uLit) gl.uniform1f(u.uLit, opening.draw);
    if (u.uLaunchLift) gl.uniform1f(u.uLaunchLift, opening.launchLift);
    if (u.uTurns) gl.uniform1f(u.uTurns, SETTINGS.garlandTurns);
    if (u.uFlowSpeed) gl.uniform1f(u.uFlowSpeed, SETTINGS.garlandFlowSpeed);
    if (u.uGrowth) gl.uniform1f(u.uGrowth, opening.growth);
    if (u.uOrbitMorph) gl.uniform1f(u.uOrbitMorph, orbit ? orbit.amount : 0);
    if (u.uOrbitScale) gl.uniform1f(u.uOrbitScale, orbit ? orbit.scale : 1);
    if (u.uOrbitT) gl.uniform1f(u.uOrbitT, orbit ? orbit.t : 0);
    if (u.uOrbitSettle) gl.uniform1f(u.uOrbitSettle, orbit ? orbit.settleE : 0);
    if (u.uOrbitFocus) { const fp = orbit && orbit.focusPt; gl.uniform3f(u.uOrbitFocus, fp ? fp.x : 0, fp ? fp.y : 0, fp ? fp.s : 0); }
    if (u.uOrbitPointer) { const pt = orbit && orbit.pointer; gl.uniform3f(u.uOrbitPointer, pt ? pt.x : 0, pt ? pt.y : 0, pt ? pt.s : 0); }
    if (u.uRibbonStart) gl.uniform1f(u.uRibbonStart, SETTINGS.phases.ribbonStart);
    if (u.uStarPosition) {
      const { x, y, z, light } = opening.star;
      gl.uniform4f(u.uStarPosition, x, y, z, light);
    }
    gl.bindVertexArray(geometry.vao);
    gl.drawArrays(mode, 0, geometry.count);
  }

  function blurPass(source, target, x, y) {
    bindTarget(target);
    gl.useProgram(blur.program);
    bindTexture(source.texture, 0);
    gl.uniform1i(blur.locations.uSource, 0);
    gl.uniform2f(blur.locations.uStep, x, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function draw(time, camera, opening) {
    bindTarget(scene);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (time < SETTINGS.phases.secondTouch + 2.1) drawGeometry(lake, lakeDust, gl.POINTS, time, camera, opening);
    if (time > SETTINGS.phases.ribbonStart + .9) drawGeometry(floor, ringPoints, gl.POINTS, time, camera, opening);
    if (opening.growth >= -.04) drawGeometry(tree, trees, gl.POINTS, time, camera, opening);
    if (opening.draw > -.02) {
      drawGeometry(band, ribbon, gl.TRIANGLE_STRIP, time, camera, opening);
      drawGeometry(threads, ribbonDust, gl.POINTS, time, camera, opening);
    }

    // The blurred pass sees only the scene's brightest peaks. The main pass stays sharp.
    gl.disable(gl.BLEND);
    gl.bindVertexArray(screen);
    bindTarget(glow);
    gl.useProgram(extract.program);
    bindTexture(scene.texture, 0);
    gl.uniform1i(extract.locations.uSource, 0);
    gl.uniform2f(extract.locations.uTexel, 1 / scene.width, 1 / scene.height);
    gl.uniform1f(extract.locations.uThreshold, SETTINGS.bloomThreshold);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const spread = canvas.height / 900;
    blurPass(glow, scratch, spread / glow.width, 0);
    blurPass(scratch, glow, 0, spread / glow.height);

    bindTarget(null);
    gl.useProgram(composite.program);
    bindTexture(scene.texture, 0);
    bindTexture(glow.texture, 1);
    gl.uniform1i(composite.locations.uSource, 0);
    gl.uniform1i(composite.locations.uBloom, 1);
    gl.uniform1f(composite.locations.uStrength, SETTINGS.bloomStrength);
    gl.uniform1f(composite.locations.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { resize, draw };
}

  return createWebGLScene(surface, particles, rings);
}
