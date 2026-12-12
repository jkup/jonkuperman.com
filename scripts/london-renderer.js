import { quayWalkAt, quayWalkers } from "./london-promenade.js"
import { cameraMatrix, makeMesh } from "./london-geometry.js"
import { surfaceGLSL } from "./london-surface.js"
import { atmosphereGLSL, cloudLattice, skyGLSL, sunrise } from "./london-atmosphere.js"
import { hungerfordTrack, landingLight } from "./london-city.js"
import { commuterTrain, ferryAt, ferryBerth, gullsAt, mooredFerryTime, vehicle, riverLaunch } from "./london-transport.js"
import { clockVertices, generateWorld } from "./london-world.js"

const vertex = `
precision highp float;
attribute vec3 aPosition, aNormal, aColor;
uniform mat4 uCamera, uSun;
uniform vec3 uOffset;
uniform vec4 uTurn;
uniform float uMirror;
uniform mediump int uKind;
varying vec3 world, normal, tint, sunCoord;
varying mediump float bankHaze;

vec3 turn(vec3 p) {
  p.xy = mat2(uTurn.z, uTurn.w, -uTurn.w, uTurn.z) * p.xy;
  p.xz = mat2(uTurn.x, -uTurn.y, uTurn.y, uTurn.x) * p.xz;
  return p;
}
void main() {
  world = turn(aPosition) + uOffset;
  normal = turn(aNormal);
  if (uKind == 8) {
    // Rasterize a margin on both sides, even for cables narrower than a pixel.
    float pad = sign(aNormal.z) * .48;
    world += turn(vec3(aNormal.xy * pad, 0.));
    normal = vec3(aNormal.z + pad, abs(aNormal.z), length(aPosition.xy));
  }
  tint = aColor;
  sunCoord = (uSun * vec4(world, 1.0)).xyz * 0.5 + 0.5;
  // A low veil beyond the South Bank separates the far roofs from the Eye.
  bankHaze = smoothstep(82., 210., world.x) * smoothstep(28., 63., world.z) * .32;
  gl_Position = uKind == 3 ? vec4(aPosition.xy,0.99999,1.0)
    : uCamera * vec4(world.x,world.y*uMirror,world.z,1.0);
}`

const cameraUniforms = `
uniform vec3 uEye, uRayCenter, uRayX, uRayY;
uniform float uSunlight;
vec3 sightline(vec2 uv) {
  vec2 ndc = uv * 2.0 - 1.0;
  return normalize(uRayCenter + ndc.x*uRayX + ndc.y*uRayY);
}`

const fragment = `
precision highp float;
varying vec3 world, normal, tint, sunCoord;
varying mediump float bankHaze;
uniform mediump int uKind;
uniform float uTime, uMirror;
uniform vec2 uInvSize;
uniform sampler2D uDepth, uReflection;
uniform vec4 uBusFront;
${cameraUniforms}
const vec3 sunrise = vec3(${sunrise.join(",")});
${surfaceGLSL}

${skyGLSL}
float shadowTap(vec2 offset,float z) {
  vec3 d=texture2D(uDepth,sunCoord.xy+offset/1024.0).rgb;
  return step(dot(d,vec3(1.,1./255.,1./65025.)),z);
}
float shadow(vec3 n) {
  if(min(sunCoord.x,sunCoord.y)<.001 || max(sunCoord.x,sunCoord.y)>.999) return 0.0;
  float z=sunCoord.z-(.00045+.00053*(1.-max(dot(n,vec3(-.5665,.7664,.3032)),0.)));
  return .25*(shadowTap(vec2(-.70,-.48),z)+shadowTap(vec2(.46,-.73),z)
    +shadowTap(vec2(.76,.42),z)+shadowTap(vec2(-.44,.80),z));
}
float materialIs(vec3 base,vec3 code) {
  vec3 d=abs(base*255.-code);
  return 1.-step(.55,max(d.x,max(d.y,d.z)));
}
float floodlights(vec3 p, vec3 n) {
  if(p.x < -44. || p.x > 34. || p.z < -28. || p.z > 19. || p.y < .7) return 0.;
  // Four real positions along the frontage. The cones widen as they climb
  // the stone; the unlit bays and the recessed side of each jamb stay cool.
  vec4 dx=p.x-vec4(-24.67,-15.53,-3.32,5.82);
  float spread=.69+max(0.,p.y-1.7)*.24;
  vec4 cones=exp(-dx*dx/(spread*spread));
  float nave=dot(cones,vec4(1.05,.67,.87,.54))*exp(-abs(p.z+1.13)*1.05)
    *exp(-max(0.,p.y-2.)*.094)*(.30+.70*max(0.,dot(n,vec3(-.54,-.34,.77))));
  vec2 corner=p.xz-vec2(-31.9,-5.4);
  float west=exp(-dot(corner*vec2(.94,.51),corner*vec2(.94,.51))/(1.1+.075*p.y))
    *(.40+.46*max(-n.x,0.))*exp(-.057*p.y);
  float tower=exp(-dot(p.xz-vec2(12.,-2.),p.xz-vec2(12.,-2.))*.019);
  return nave+west+tower*(.31+.39*exp(-abs(p.y-21.0)*.22));
}
void main() {
  if(uKind==6) {
    vec3 d=fract(gl_FragCoord.z*vec3(1.,255.,65025.));
    d.xy-=d.yz/255.; gl_FragColor=vec4(d,1.);return;
  }
  vec2 uv=gl_FragCoord.xy*uInvSize;
  vec3 ray=sightline(uv);
  if(uKind==3) {
    ray.y*=uMirror;
    gl_FragColor=vec4(dawnSky(ray),1.);return;
  }
  if(uMirror<0. && world.y<.3) discard;
  if(uKind==8) {
    // Integrate the cable across one pixel, in the same units as its
    // interpolated edge distances. Lighten overlapping wires near the hub.
    float pixel=2.*length(uRayY)*uInvSize.y/gl_FragCoord.w;
    vec2 edges=(abs(normal.x)+vec2(normal.y,-normal.y))/pixel;
    vec2 coverage=smoothstep(vec2(-.68),vec2(.68),edges);
    float alpha=(coverage.x-coverage.y)*mix(.48,.94,smoothstep(.9,4.7,normal.z));
    vec3 steel=tint*.22+vec3(.046,.063,.135);
    gl_FragColor=vec4(steel,alpha);return;
  }
  vec3 n=normalize(normal)*(gl_FrontFacing?uMirror:-uMirror);
  vec3 eye=vec3(uEye.x,uEye.y*uMirror,uEye.z);
  vec3 toEye=normalize(eye-world);
  float travel=length(eye-world);
  vec3 color;
  if(uKind==2) {
    vec2 bend;
    thamesMaterial(world,toEye,uTime,uInvSize,uEye.y,color,bend);
    vec3 mirror=texture2D(uReflection,clamp(uv+bend,0.002,0.998)).rgb;
    vec3 mirror2=texture2D(uReflection,clamp(uv+bend*1.43+vec2(.0011,-.0014),.002,.998)).rgb;
    mirror=mix(mirror,mirror2,.36);
    float fresnel=pow(1.-max(toEye.y,0.),2.);
    color=mix(color,mirror*vec3(.95,.89,.93),.25+.48*fresnel);
    color+=max(mirror-.48,0.)*vec3(.70,.52,.38);
    // Broken specular reflections stretch towards the viewer. The central
    // channel catches the sun while the two embankments stay in shade.
    float across=dot(ray.xz,vec2(-sunrise.z,sunrise.x));
    float shore=smoothstep(1.,8.,min(world.z,32.-world.z));
    float path=exp(-abs(across+bend.x*3.)*14.)*shore;
    float ripple=surfNoise(world.xz*vec2(6.2,1.5)+vec2(-uTime*.92,0.));
    float sparkle=smoothstep(.54,.83,ripple+.039*sin(world.x*19.-uTime));
    color+=uSunlight*path*(vec3(1.,.42,.13)*(.24+sparkle*.72)+vec3(1.,.84,.4)*path*sparkle);
  } else {
    vec3 base=tint, litWindows=vec3(0);
    if(uKind==0) facadeMaterial(tint,world,n,toEye,uTime,base,litWindows);
    float sun=max(dot(n,vec3(-.5665,.7664,.3032)),0.);
    float skyWeight=.47+.53*max(n.y,0.);
    float inShadow=shadow(n);
    vec3 irradiance=vec3(.205,.265,.48)+skyWeight*vec3(.055,.09,.18)
      +sun*(1.-.88*inShadow)*vec3(.38,.20,.14);
    float flood=uKind==0?floodlights(world,n):0.;
    irradiance+=vec3(1.68,1.06,.24)*flood;
    // The shaded lamp spills onto the pontoon, the waiting passengers and the moored hull.
    vec3 toPierLamp=vec3(${landingLight.join(",")})-world;
    float lampDistance2=dot(toPierLamp,toPierLamp);
    if(lampDistance2<25. && toPierLamp.y>0.) {
      float lambert=max(0.,dot(n,toPierLamp)*inversesqrt(max(.01,lampDistance2)));
      float falloff=1.-lampDistance2/25.;
      irradiance+=vec3(1.18,.78,.40)*lambert*falloff*falloff*smoothstep(0.,.55,toPierLamp.y);
    }
    color=base*irradiance+vec3(.012,.016,.042);
    // Glancing skies give slate, zinc and damp tarmac a low, cool sheen.
    float grazing=pow(1.-clamp(dot(n,toEye),0.,1.),3.);
    color+=grazing*(.016+max(n.y,0.)*.09)*vec3(1.,.57,.47);
    color+=vec3(.36,.15,.05)*max(dot(sunrise,n),0.)*grazing;
    vec2 northLamp=vec2(mod(world.x+117.,6.)-3.,world.z-1.67);
    vec2 southLamp=vec2(mod(world.x+115.,8.)-4.,world.z-31.60);
    float poolDist=min(dot(northLamp,northLamp),dot(southLamp,southLamp));
    float groundPool=exp(-.24*poolDist)*exp(-.72*abs(world.y-.88));
    color+=vec3(.41,.185,.044)*groundPool;
    float groundSky=exp(-.38*max(world.y-.75,0.))*(1.-.48*sun);
    color*=1.-.18*groundSky;
    color+=litWindows*vec3(1.43,1.22,1.);
    float dial=materialIs(tint,vec3(255,219,161));
    float amber=max(materialIs(tint,vec3(255,211,148)),dial);
    float ice=materialIs(tint,vec3(213,239,243)),red=materialIs(tint,vec3(255,75,52));
    color=mix(color,vec3(1.,.88,.62),amber);
    // Backlit glass carries through the first bank of mist.
    color+=vec3(.33,.21,.035)*dial*smoothstep(95.,135.,travel);
    color=mix(color,vec3(.60,.89,1.),ice);
    color=mix(color,vec3(1.,.23,.13),red);
    if(uKind==5 && world.y>6.) {
      // The Eye's capsules and rim are lit in a cooler white than the quays.
      color+=mix(vec3(.17,.26,.32),vec3(.14,.28,.50),uSunlight)
        *smoothstep(10.8,12.4,length(world-vec3(48.8,15.6,40.5)));
    }
    if(uKind==4){
      float phase=surfHash(floor(world.xz*.5+.1))*37.;
      float glow=smoothstep(-.33,.33,sin(phase+uTime*.089));
      color=mix(vec3(.13,.18,.23),vec3(.99,.75,.48),.12+.88*glow);
    }
  }
  float distance=max(0.,travel-68.);
  float air=1.-exp(-distance*.0043);
  float sunbeam=exp(-length(vec3(ray.x,ray.y*uMirror,ray.z)-sunrise)*5.);
  // Cool air in the streets, then increasingly warm backlight on each
  // successive roofline. Keep the silhouettes of the nearest spires crisp.
  vec3 haze=mix(vec3(.18,.265,.55),vec3(.65,.39,.49),air);
  haze=mix(vec3(.22,.33,.45)+air*.17,haze,uSunlight);
  color=mix(color,haze,air*.92+bankHaze*.4);
  color+=vec3(.97,.48,.105)*sunbeam*(.047+air*.78)*uSunlight;
  gl_FragColor=vec4(color,min(.998,travel/550.));
}`

const screenVertex=`
attribute vec2 aPosition;
varying vec2 uv;
void main(){uv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}
`
const weatherFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D uScene;
uniform vec2 uSunUV;
uniform float uTime,uReveal;
${cameraUniforms}
${atmosphereGLSL}
void main(){
  float limit=texture2D(uScene,uv).a*550.;
  vec4 cloud=flightClouds(uEye,sightline(uv),limit,uTime,uReveal);
  float noise=fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)))-.5;
  // Integrate light shafts in the existing low-resolution mist pass. Sky
  // visibility comes from the depth channel, so the spires cut into the rays.
  vec2 delta=uSunUV-uv;
  float radial=length(delta*vec2(length(uRayX),length(uRayY)));
  float haze=(1.-smoothstep(.02,.36,radial))*smoothstep(26.,160.,limit)*uSunlight;
  if(haze>.001) {
    float exposure=0.;
    for(int i=0;i<18;i++) {
      float f=(float(i)+.5+noise)/18.;
      vec4 sampleLight=texture2D(uScene,uv+delta*f);
      exposure+=smoothstep(.96,1.,sampleLight.a)*sampleLight.g*(1.-f);
    }
    cloud.rgb+=vec3(1.,.63,.28)*haze*exposure*.023*(1.-cloud.a);
  }
  // Dither before the weather target is rounded to eight bits. The linear
  // upscale then reconstructs gradual changes in both colour and transmission.
  gl_FragColor=cloud+vec4(noise/255.)*smoothstep(0.,.01,cloud.r);
}`
const bloomFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D uSource;
uniform vec2 uStride;
uniform float uExtract;
vec3 sampleGlow(vec2 pt){
  vec3 c=texture2D(uSource,pt).rgb;
  float v=dot(c,vec3(.30,.58,.12));
  return c*mix(1.,smoothstep(.67,.98,v),uExtract);
}
void main(){
  vec3 glow=sampleGlow(uv)*.227;
  glow+=(sampleGlow(uv+uStride*1.385)+sampleGlow(uv-uStride*1.385))*.316;
  glow+=(sampleGlow(uv+uStride*3.23)+sampleGlow(uv-uStride*3.23))*.0705;
  gl_FragColor=vec4(glow,1.);
}`
const weatherScale=.36
const finishFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D uScene,uWeather,uGlow;
uniform vec2 uPixel;
float luma(vec3 c){return dot(c,vec3(.25,.56,.19));}
void main(){
  vec3 c=texture2D(uScene,uv).rgb;
  // Follow high-contrast edges in screen space, particularly the Eye's narrow cables.
  float nw=luma(texture2D(uScene,uv+vec2(-uPixel.x,uPixel.y)).rgb);
  float ne=luma(texture2D(uScene,uv+uPixel).rgb);
  float sw=luma(texture2D(uScene,uv-uPixel).rgb);
  float se=luma(texture2D(uScene,uv+vec2(uPixel.x,-uPixel.y)).rgb);
  float lo=min(luma(c),min(min(nw,ne),min(sw,se)));
  float hi=max(luma(c),max(max(nw,ne),max(sw,se)));
  if(hi-lo>max(.035,hi*.12)) {
    vec2 dir=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
    float scale=min(abs(dir.x),abs(dir.y))+max(.008,(nw+ne+sw+se)*.03125);
    dir=clamp(dir/scale,-6.,6.)*uPixel;
    vec3 a=.5*(texture2D(uScene,uv-dir*.167).rgb+texture2D(uScene,uv+dir*.167).rgb);
    vec3 b=a*.5+.25*(texture2D(uScene,uv-dir*.5).rgb+texture2D(uScene,uv+dir*.5).rgb);
    float lb=luma(b);
    c=lb<lo || lb>hi?a:b;
  }
  c+=texture2D(uGlow,uv).rgb*.21;
  // Four bilinear taps blend neighbouring cloud integrals without softening
  // the full-resolution skyline, ferry, or clock.
  vec2 tap=uPixel*(.58/${weatherScale});
  vec2 across=vec2(tap.x,-tap.y);
  vec4 fog=.25*(texture2D(uWeather,uv+tap)+texture2D(uWeather,uv-tap)
    +texture2D(uWeather,uv+across)+texture2D(uWeather,uv-across));
  c=c*(1.-fog.a)+fog.rgb;
  c=mix(c,c*c*(3.-2.*c),.28);
  c*=1.-.10*smoothstep(.17,.72,length(uv-.5));
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor=vec4(clamp(c+(grain-.5)*.0032,0.,1.),1.);
}`

function smooth(min,max,x) {
  const t = Math.min(1, Math.max(0,(x-min)/(max-min)))
  return t*t*(3-2*t)
}

// The eastern bend is shared with the quays and city blocks around Hungerford Bridge.
function waterMesh() {
  const m = makeMesh(600) // Two triangles for each six-unit strip.
  const bank = x => 33*smooth(96,236,x) - 12*smooth(298,448,x)
  for (let x=-900; x<900; x+=6) {
    const a=bank(x), b=bank(x+6)
    m.quad([x,0,2+a],[x,0,30+a],[x+6,0,30+b],[x+6,0,2+b],"#345665")
  }
  return m
}

const lightVertex = `
precision highp float;
attribute vec3 aPosition, aColor;
uniform mat4 uCamera;
uniform float uFocal,uMirror;
varying vec3 tint;
void main(){
  gl_Position=uCamera*vec4(aPosition.x,aPosition.y*uMirror,aPosition.z,1.);
  gl_PointSize=clamp(2.65*uFocal/max(1.,gl_Position.w),3.,48.);
  tint=aColor;
}`
const lightFragment = `
precision mediump float;
varying vec3 tint;
void main(){
  vec2 off=gl_PointCoord*2.-1.;
  float r2=dot(off,off);
  float halo=exp(-r2*5.2)*.24+exp(-r2*64.)*.73;
  gl_FragColor=vec4(tint*halo*(1.-smoothstep(.65,1.,r2)),0.);
}`

const flightDuration=12

export function flightCamera(width,height,t,overview=false) {
  // Enter the shot already travelling, banking out over the river. Vertical
  // motion settles first, leaving a slow lateral glide along the embankment.
  const elapsed=overview?flightDuration:t
  const p=Math.min(1,Math.max(0,elapsed/flightDuration))
  const approach=(1-p)**2*(1+1.03*p)
  const reveal=1-approach
  // A single break in the cloud lights the crossing. The still view uses
  // the same soft light as the landing, regardless of the animation clock.
  const sunlight=smooth(1.25,5.6,elapsed)*(1-.79*smooth(7.3,flightDuration,elapsed))
  const compact=width<=768
  const aspect=width/height
  const minTan=(compact ? .40 : .625)/aspect
  const tan=reveal*Math.max(.355,minTan)+approach*Math.max(.426,minTan)
  const drift=Math.sin(t*.024)
  const eye=[-80-approach*27+drift*2.4,13.6+36*approach**1.45,27+approach*29+drift*2.2]
  const target=[12,13+approach*5,compact?13:8]
  const norm=a=>{const d=Math.hypot(...a);return a.map(v=>v/d)}
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const f=norm(target.map((v,i)=>v-eye[i]))
  const r=norm([-f[2],0,f[0]])
  const u=[-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]]
  // Off-axis projection preserves the landmark's perspective while reserving room for the title.
  const shift=compact?0:.30
  const near=2.2,far=665
  const az=(far+near)/(far-near),bz=-2*far*near/(far-near)
  const xs=r.map((v,i)=>v/(tan*aspect)+shift*f[i]), ys=u.map(v=>v/tan)
  const matrix=new Float32Array([
    xs[0],ys[0],az*f[0],f[0], xs[1],ys[1],az*f[1],f[1], xs[2],ys[2],az*f[2],f[2],
    -dot(xs,eye),-dot(ys,eye),bz-az*dot(f,eye),-dot(f,eye),
  ])
  const rayX=r.map(v=>v*tan*aspect),rayY=u.map(v=>v*tan)
  const depth=dot(f,sunrise)
  const sunUV=[.5+.5*dot(xs,sunrise)/depth,.5+.5*dot(ys,sunrise)/depth]
  return {matrix,reveal,sunlight,eye,rayX,rayY,sunUV,focalRatio:.5/tan,rayCenter:f.map((v,i)=>v-shift*rayX[i])}
}

function pathSampler(route) {
  const points = route.points || [route.from, route.to]
  let length = 0
  const spans = points.slice(1).map((p,i)=>{
    const a = points[i], delta = p.map((v,k)=>v-a[k])
    const distance = Math.hypot(...delta)
    const start = length
    length += distance
    return {a, delta, distance, start, yaw:Math.atan2(delta[0],delta[2])}
  }).filter(s=>s.distance>0)
  return t=>{
    const at = (route.phase*length + t*route.speed) % length
    const s = spans.find(s=>at < s.start+s.distance) || spans[spans.length-1]
    const f = (at-s.start)/s.distance
    return {position:s.a.map((v,k)=>v+s.delta[k]*f), yaw:s.yaw}
  }
}

function createProgram(gl, vertexSource, fragmentSource, names) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const message=gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(message || "The flight shaders could not be linked")
  }
  const uniforms=Object.fromEntries(names.split(" ").map(name=>[name,gl.getUniformLocation(program,name)]))
  return {program,uniforms,position:gl.getAttribLocation(program,"aPosition")}
}

function renderTarget(gl, withDepth=false, filter=gl.LINEAR) {
  const fbo=gl.createFramebuffer(), texture=gl.createTexture()
  const depth=withDepth?gl.createRenderbuffer():null
  let width=0,height=0
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  return {
    texture,
    resize(w,h) {
      if (width===w && height===h) return
      width=w; height=h
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
      if (depth) {
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error("Scene framebuffer unavailable")
      gl.bindTexture(gl.TEXTURE_2D,null)
    },
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.viewport(0,0,width,height)
    },
    releaseBuffer() {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      if (depth) gl.deleteRenderbuffer(depth)
      gl.deleteFramebuffer(fbo)
    },
  }
}

const domViewport = canvas => ({
  width: canvas.clientWidth, height: canvas.clientHeight, dpr: window.devicePixelRatio || 1,
})

export function createFlightRenderer(canvas,prepared,viewport=()=>domViewport(canvas)) {
  // Only the final full-screen pass draws to the canvas. The geometry
  // targets each have their own depth buffer.
  const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"})
  if (!gl) throw new Error("WebGL unavailable")
  const rayUniforms="uEye uRayCenter uRayX uRayY uSunlight"
  const scene=createProgram(gl,vertex,fragment,"uCamera uSun uKind uTurn uOffset uMirror uDepth uReflection uTime uInvSize uFerryStern uFerryTrail uBusFront "+rayUniforms)
  const mist=createProgram(gl,screenVertex,weatherFragment,"uScene uNoise uTime uReveal uSunUV "+rayUniforms)
  const lattice=cloudLattice(gl)
  const lampsPass=createProgram(gl,lightVertex,lightFragment,"uCamera uFocal uMirror")
  const lampTint=gl.getAttribLocation(lampsPass.program,"aColor")
  const blur=createProgram(gl,screenVertex,bloomFragment,"uSource uStride uExtract")
  const final=createProgram(gl,screenVertex,finishFragment,"uScene uWeather uGlow uPixel")
  const attrib=[scene.position,...["aNormal","aColor"].map(name=>gl.getAttribLocation(scene.program,name))]
  const uniforms=scene.uniforms
  const origin=[0,0,0]
  function uploadData(vertices) {
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    return {buffer,count:vertices.length/9}
  }
  const upload=mesh=>uploadData(mesh.toFloat32Array())
  const plane=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,plane)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  function paint(geometry,kind,at=origin,yaw=0,roll=0) {
    gl.bindBuffer(gl.ARRAY_BUFFER,geometry.buffer)
    attrib.forEach((loc,i)=>gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12))
    gl.uniform1i(uniforms.uKind,kind)
    gl.uniform3f(uniforms.uOffset,...at)
    gl.uniform4f(uniforms.uTurn,Math.cos(yaw),Math.sin(yaw),Math.cos(roll),Math.sin(roll))
    gl.drawArrays(gl.TRIANGLES,geometry.first || 0,geometry.count)
  }
  function geometryPass(){
    gl.useProgram(scene.program)
    gl.enable(gl.DEPTH_TEST)
    attrib.forEach(i=>gl.enableVertexAttribArray(i))
  }
  function fullscreen(pass) {
    gl.useProgram(pass.program)
    gl.disable(gl.DEPTH_TEST)
    attrib.forEach(i=>gl.disableVertexAttribArray(i))
    gl.bindBuffer(gl.ARRAY_BUFFER,plane)
    gl.enableVertexAttribArray(pass.position)
    gl.vertexAttribPointer(pass.position,2,gl.FLOAT,false,0,0)
  }
  const triangle=()=>gl.drawArrays(gl.TRIANGLES,0,3)
  function texture(loc,unit,tex) {
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.uniform1i(loc,unit)
  }
  function rays(u,cam) {
    gl.uniform3f(u.uEye,...cam.eye)
    gl.uniform1f(u.uSunlight,cam.sunlight)
    gl.uniform3f(u.uRayCenter,...cam.rayCenter)
    gl.uniform3f(u.uRayX,...cam.rayX)
    gl.uniform3f(u.uRayY,...cam.rayY)
  }
  const world=prepared || generateWorld()
  const {lamps,routes,wheel,clockOffset}=world
  let clockMinute=world.clockMinute
  const city=uploadData(world.city),river=upload(waterMesh()),launch=upload(riverLaunch())
  const gulls={buffer:gl.createBuffer(),count:0}
  const wheelMesh=uploadData(wheel.vertices)
  const rim={...wheelMesh,count:wheel.cableStart}
  const cables={...wheelMesh,first:wheel.cableStart,count:wheelMesh.count-wheel.cableStart}
  const pane=makeMesh()
  for (const {x,y,z,w=.48,h=.65,color="#ffdf97",facing} of lamps) {
    if (facing==="east") {
      pane.quad([x+.018,y-h/2,z+w/2],[x+.018,y-h/2,z-w/2],[x+.018,y+h/2,z-w/2],[x+.018,y+h/2,z+w/2],color)
    } else {
      pane.quad([x-w/2,y-h/2,z+.018],[x+w/2,y-h/2,z+.018],[x+w/2,y+h/2,z+.018],[x-w/2,y+h/2,z+.018],color)
    }
  }
  const windows=upload(pane),models=new Map()
  const traffic=routes.map(route=>{
    const key=route.kind+route.color
    if (!models.has(key)) models.set(key,upload(vehicle(route.kind,route.color)))
    return {kind:route.kind,geometry:models.get(key),sample:pathSampler(route),pose:null}
  })
  const bus=traffic.find(car=>car.kind==="bus")
  const walkerPoses=new Map()
  function paintWalkers(walk) {
    if (!walk) return
    if (!walkerPoses.has(walk.step)) walkerPoses.set(walk.step,upload(quayWalkers(walk.step)))
    paint(walkerPoses.get(walk.step),5,walk.position,walk.yaw)
  }
  const backdrop=makeMesh()
  backdrop.tri([-1,-1,0],[3,-1,0],[-1,3,0],"#66819e")
  const sky=upload(backdrop)
  // An additive optical halo around the actual gas-lamp positions. Keep depth writes off
  // so the mist pass still has the distance to the opaque surface behind each halo.
  const practicals=[]
  function lamp(x,y,z) { practicals.push(x,y,z,1,.61,.29) }
  lamp(...landingLight)
  for(let x=-114;x<=120;x+=6) if(Math.abs(x-34)>3.4 && Math.abs(x+106)>3) lamp(x,3.42,1.67)
  for(let x=-111;x<=121;x+=8) if(Math.abs(x-34)>3.4 && Math.abs(x+106)>3) lamp(x,3.72,31.6)
  for(const side of [-1,1]) for(let i=0;i<4;i++) lamp(34+side*2.87,5.38,4+i*7)
  const lightsBuffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,lightsBuffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(practicals),gl.STATIC_DRAW)
  function lightHalos(cam,reflected){
    gl.useProgram(lampsPass.program)
    attrib.forEach(i=>gl.disableVertexAttribArray(i))
    gl.bindBuffer(gl.ARRAY_BUFFER,lightsBuffer)
    for(const [location,offset] of [[lampsPass.position,0],[lampTint,12]]){
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,offset)
    }
    gl.uniformMatrix4fv(lampsPass.uniforms.uCamera,false,cam.matrix)
    gl.uniform1f(lampsPass.uniforms.uMirror,reflected?-1:1)
    gl.uniform1f(lampsPass.uniforms.uFocal,(reflected?mh:h)*cam.focalRatio)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    gl.drawArrays(gl.POINTS,0,practicals.length/6)
    gl.disableVertexAttribArray(lampTint)
  }
  const shadow=renderTarget(gl,true,gl.NEAREST)
  const sunlight=cameraMatrix([-156,221,77],[8,0,-11],260,244,50,525)
  gl.depthFunc(gl.LEQUAL)
  geometryPass()
  shadow.resize(1024,1024)
  shadow.bind()
  gl.clearColor(1,1,1,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniformMatrix4fv(uniforms.uSun,false,sunlight)
  gl.uniformMatrix4fv(uniforms.uCamera,false,sunlight)
  gl.uniform1f(uniforms.uMirror,1)
  // The shallow hands move over illuminated glass; exclude them from the baked shadows.
  paint({buffer:city.buffer,count:clockOffset/9},6)
  paint(wheelMesh,6,wheel.center,wheel.yaw)
  shadow.releaseBuffer()
  const mirror=renderTarget(gl,true), film=renderTarget(gl,true), weather=renderTarget(gl)
  const glowX=renderTarget(gl),glowY=renderTarget(gl)
  let width,height,w,h,mw,mh,bw,bh,lastReflection=-Infinity
  let reflectedOverview,reflectedFerryOffset
  let pixelScale=1
  function resize() {
    const view=viewport()
    const cssWidth=Math.max(1,view.width),cssHeight=Math.max(1,view.height)
    const layoutChanged=width!==cssWidth || height!==cssHeight
    width=cssWidth
    height=cssHeight
    const ratio=Math.min(Math.max(1.4,view.dpr),2,2560/width,Math.sqrt(2800000/(width*height)))*pixelScale
    const nextW=Math.max(1,Math.round(width*ratio)),nextH=Math.max(1,Math.round(height*ratio))
    if(!layoutChanged && w===nextW && h===nextH) return false
    lastReflection=-Infinity
    if(w===nextW && h===nextH) return true
    w=nextW; h=nextH
    canvas.width=w; canvas.height=h
    mw=Math.max(1,Math.round(w*.48)); mh=Math.max(1,Math.round(h*.48))
    bw=Math.max(1,Math.ceil(w/4)); bh=Math.max(1,Math.ceil(h/4))
    mirror.resize(mw,mh); film.resize(w,h)
    // The low-frequency cloud field is intentionally decoupled from facade resolution.
    weather.resize(Math.max(1,Math.round(w*weatherScale)),Math.max(1,Math.round(h*weatherScale)))
    glowX.resize(bw,bh); glowY.resize(bw,bh)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    return true
  }
  let train
  function cityPass(cam,seconds,reflected,ferry) {
    const target=reflected?mirror:film
    target.bind()
    geometryPass()
    gl.clearColor(.21,.30,.41,1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    if (reflected) {
      // Water is entirely below the horizon. Leave room for the two
      // displaced reflection taps, but skip shading the unused sky above.
      const horizon=.5-.5*cam.rayCenter[1]/cam.rayY[1]
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0,0,mw,Math.ceil(mh*horizon)+8)
    }
    rays(uniforms,cam)
    gl.uniformMatrix4fv(uniforms.uCamera,false,cam.matrix)
    gl.uniform1f(uniforms.uTime,seconds)
    gl.uniform1f(uniforms.uMirror,reflected?-1:1)
    gl.uniform2f(uniforms.uInvSize,1/(reflected?mw:w),1/(reflected?mh:h))
    texture(uniforms.uDepth,0,shadow.texture)
    // Both samplers must be detached from the current render target, even for shader branches that skip reading it.
    texture(uniforms.uReflection,1,reflected?shadow.texture:mirror.texture)
    if (bus) {
      const {position,yaw}=bus.pose
      const dx=Math.sin(yaw),dz=Math.cos(yaw)
      gl.uniform4f(uniforms.uBusFront,position[0]+2.366*dx,position[2]+2.366*dz,dx,dz)
    }
    paint(city,0)
    const rotation=seconds*.0063
    paint(rim,5,wheel.center,wheel.yaw,rotation)
    paint(windows,4)
    // Both ends of this pass are hidden by the buildings on the approaches.
    const trainTime = seconds % 112 - 25
    if (Math.abs(trainTime) < 7) {
      train ??= upload(commuterTrain())
      paint(train,5,[hungerfordTrack.x,hungerfordTrack.deck,17 + 5.3 * trainTime])
    }
    paintWalkers(quayWalkAt(ferry))
    for (const car of traffic) {
      const {position,yaw}=car.pose
      paint(car.geometry,5,position,yaw)
    }
    paint(launch,5,[ferry.x,ferryBerth.y,ferry.z],ferry.yaw)
    if (gulls.count) paint(gulls,7)
    if(!reflected) {
      gl.uniform4f(uniforms.uFerryStern,ferry.sternX,ferry.sternZ,ferry.dx,ferry.dz)
      gl.uniform4f(uniforms.uFerryTrail,ferry.tail.x,ferry.tail.z,ferry.length,ferry.wash)
      paint(river,2)
    }
    // Fill only the pixels left uncovered by the city and river.
    paint(sky,3)
    // Blend only against visible surfaces. Preserve the distance in alpha
    // for the weather pass, and let foreground buildings occlude the wires.
    gl.depthMask(false)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE)
    paint(cables,8,wheel.center,wheel.yaw,rotation)
    lightHalos(cam,reflected)
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    if (reflected) gl.disable(gl.SCISSOR_TEST)
  }
  function draw(seconds,overview=false,ferryOffset=overview?mooredFerryTime:0) {
    const cam=flightCamera(width,height,seconds,overview)
    const ferry=ferryAt(seconds+ferryOffset)
    // Both the city and its reflection use the same traffic positions.
    for (const car of traffic) car.pose=car.sample(seconds)
    const flock=gullsAt(seconds)
    gulls.count=flock ? flock.length/9 : 0
    if (flock) {
      gl.bindBuffer(gl.ARRAY_BUFFER,gulls.buffer)
      gl.bufferData(gl.ARRAY_BUFFER,flock,gl.STREAM_DRAW)
    }
    if(cam.reveal<1 || seconds-lastReflection>=.062 || seconds<=lastReflection ||
       overview!==reflectedOverview || ferryOffset!==reflectedFerryOffset) {
      cityPass(cam,seconds,true,ferry)
      lastReflection=seconds
      reflectedOverview=overview
      reflectedFerryOffset=ferryOffset
    }
    cityPass(cam,seconds,false,ferry)
    weather.bind()
    fullscreen(mist)
    rays(mist.uniforms,cam)
    texture(mist.uniforms.uScene,0,film.texture)
    texture(mist.uniforms.uNoise,1,lattice)
    gl.uniform2f(mist.uniforms.uSunUV,...cam.sunUV)
    gl.uniform1f(mist.uniforms.uTime,seconds)
    gl.uniform1f(mist.uniforms.uReveal,cam.reveal)
    triangle()
    glowX.bind()
    fullscreen(blur)
    texture(blur.uniforms.uSource,0,film.texture)
    gl.uniform2f(blur.uniforms.uStride,1/bw,0)
    gl.uniform1f(blur.uniforms.uExtract,1)
    triangle()
    glowY.bind()
    texture(blur.uniforms.uSource,0,glowX.texture)
    gl.uniform2f(blur.uniforms.uStride,0,1/bh)
    gl.uniform1f(blur.uniforms.uExtract,0)
    triangle()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,w,h)
    fullscreen(final)
    texture(final.uniforms.uScene,0,film.texture)
    texture(final.uniforms.uWeather,1,weather.texture)
    texture(final.uniforms.uGlow,2,glowY.texture)
    gl.uniform2f(final.uniforms.uPixel,1/w,1/h)
    triangle()
  }
  resize()
  return {
    resize,draw,
    updateClock(minute) {
      if (minute===clockMinute) return false
      gl.bindBuffer(gl.ARRAY_BUFFER,city.buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER,clockOffset*4,clockVertices(minute))
      clockMinute=minute
      lastReflection=-Infinity
      return true
    },
    easeGpuLoad() {
      if(pixelScale<=.62) return
      pixelScale=Math.max(.62,pixelScale*.83)
      resize()
    },
  }
}

// The worker and the DOM fallback use the same clock. Only surface state crosses
// threads, so slow frames never leave a backlog of queued drawing commands.
export function createFlightPlayer(canvas, report, prepared, initialSeconds=0) {
  let seconds=initialSeconds, ferryOffset=0, state, renderer
  let request=0, dirty=true, contextLost=false, ready=false
  let lastPaint=null, lastTick=0, nextPaint=0
  let smoothFlight=true, missedFrames=0, slowFrames=0
  let disposed=false
  const hasFrameClock=typeof requestAnimationFrame==="function"
  const schedule=hasFrameClock ? fn=>requestAnimationFrame(fn) : fn=>setTimeout(()=>fn(performance.now()),1000/30)
  const cancel=hasFrameClock ? id=>cancelAnimationFrame(id) : id=>clearTimeout(id)

  function stop() {
    if (request) cancel(request)
    request=0
    lastPaint=null
    missedFrames=slowFrames=0
  }
  function paint() {
    renderer.draw(seconds,state.overviewId>0,ferryOffset)
  }
  function fail() {
    dispose()
    report("error",seconds)
  }
  function frame(now) {
    request=0
    if (disposed || contextLost) return
    const flying=smoothFlight && !state.overviewId && seconds<flightDuration
    const interval=1000/(flying?60:30)
    if (lastPaint===null) {
      lastPaint=lastTick=now
      nextPaint=now+interval
    }
    // Only late browser callbacks indicate overload. A deliberately skipped
    // refresh on a 75 Hz panel also gives 26.7 ms between draws.
    const tickMs=now-lastTick
    lastTick=now
    if (flying) {
      missedFrames=tickMs>26?missedFrames+1:Math.max(0,missedFrames-1)
      if (missedFrames>=6) smoothFlight=false
    }
    slowFrames=tickMs>48?slowFrames+1:Math.max(0,slowFrames-1)
    try {
      if (now>=nextPaint-1) {
        seconds+=Math.min(now-lastPaint,120)/1000
        lastPaint=now
        // Carry the fractional interval across refreshes. After a stall,
        // skip expired deadlines instead of trying to paint a backlog.
        nextPaint+=interval
        if (nextPaint<=now+1) nextPaint=now+interval
        if (slowFrames>=8) {
          renderer.easeGpuLoad()
          slowFrames=0
        }
        paint()
      }
      request=schedule(frame)
    } catch { fail() }
  }
  function update(next) {
    if (disposed) return
    if (state && next.replayId!==state.replayId) {
      seconds=0
      ferryOffset=0
      lastPaint=null
      smoothFlight=true
      missedFrames=slowFrames=0
      dirty=true
    }
    if (next.overviewId && next.overviewId!==state?.overviewId) {
      ferryOffset=mooredFerryTime-seconds
      dirty=true
    }
    state=next
    if (!state.visible || contextLost) { stop();return }
    try {
      if (!renderer) {
        renderer=createFlightRenderer(canvas,prepared,()=>state)
        prepared=null
        dirty=true
      }
      const clockChanged=renderer.updateClock(Math.floor(Date.now()/60000))
      if (renderer.resize() || dirty || (clockChanged && !state.playing)) {
        paint()
        dirty=false
      }
      if (!ready) {
        ready=true
        report("ready",seconds)
      }
      if (state.playing) {
        if (!request) request=schedule(frame)
      } else stop()
    } catch { fail() }
  }
  function onLost(event) {
    event.preventDefault()
    stop()
    contextLost=true
    ready=false
    renderer=null
    report("lost",seconds)
  }
  function onRestored() {
    contextLost=false
    if (state) update(state)
  }
  function dispose() {
    disposed=true
    stop()
    canvas.removeEventListener("webglcontextlost",onLost)
    canvas.removeEventListener("webglcontextrestored",onRestored)
  }
  canvas.addEventListener("webglcontextlost",onLost)
  canvas.addEventListener("webglcontextrestored",onRestored)
  return {update,dispose}
}
