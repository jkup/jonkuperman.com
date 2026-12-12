// The sun stays fixed over the river bend. Use the same angular coordinates
// for the sky, the haze between buildings and the path of light on the water.
export const sunrise = [.9966, .071, -.041]
export const skyGLSL = `
vec3 skyLight(float altitude, float across) {
  float daybreak = exp(-across*across*4.2);
  vec3 low = mix(vec3(.60,.38,.57), vec3(.99,.56,.23), daybreak);
  vec3 middle = mix(vec3(.20,.27,.52), vec3(.87,.38,.42), daybreak);
  vec3 high = mix(vec3(.03,.10,.24), vec3(.065,.25,.55), daybreak);
  vec3 sky = mix(low, middle, smoothstep(.015,.19,altitude));
  return mix(sky, high, smoothstep(.08,.30,altitude));
}

float cloudField(vec2 p) {
  const mat2 spin = mat2(1.63, 1.23, -1.23, 1.63);
  float f = .45 * surfNoise(p);
  p = spin * p + 13.5;
  f += .25 * surfNoise(p);
  p = spin * p + 3.2;
  f += .15 * surfNoise(p);
  p = spin * p;
  f += .09 * surfNoise(p);
  p = spin * p;
  return f + .045 * surfNoise(p) + .015 * surfNoise(spin * p);
}

vec3 dawnSky(vec3 ray) {
  float y = max(0.,ray.y);
  float x = dot(ray.xz,vec2(-sunrise.z,sunrise.x));
  float radius = length(ray - sunrise);
  float glow = exp(-radius*5.);
  vec3 sky = skyLight(y,x);
  // Long, wind-sheared cirrus over a broken cloud bank. Backlight catches
  // the lower edge and the thin filaments that cross the sun.
  vec2 p = vec2(x + uTime*.0014, y);
  float streak = cloudField(p*vec2(6.,69.) + vec2(14.6,1.7));
  sky += smoothstep(.42,.74,streak)*vec3(.43,.21,.15)*smoothstep(.06,.33,y);
  float halo = exp(-radius*31.);
  sky += vec3(1.,.72,.32) * (.32*glow + .69*halo);
  vec2 bank = p*vec2(6.2,17.);
  bank.y += .41*sin(x*4.) + (streak-.5)*.27;
  float density = cloudField(bank+vec2(2.2,5.8)) - .14*smoothstep(.18,.41,y);
  density -= .23*(1.-smoothstep(.015,.24,radius));
  float edge = smoothstep(.485,.54,density) * smoothstep(.015,.12,y);
  vec3 lit = mix(vec3(.85,.37,.37),vec3(1.,.66,.26),glow);
  vec3 shade = mix(vec3(.08,.14,.36),vec3(.71,.29,.34),glow);
  vec3 clouds = mix(lit,shade,smoothstep(.50,.71,density+.27*y));
  sky = mix(sky,clouds,edge*.92);
  // The direct sun has a defined limb. As the air thickens, light spreads
  // past its edge and the thin bands of cloud lose their hard contrast.
  float softness = mix(.009,.0015,uSunlight);
  float disc = 1.-smoothstep(.024-softness,.024+softness,radius);
  sky = mix(sky,vec3(1.,.995,.87),disc);
  float veil = smoothstep(.54,.76,streak) * (1.-smoothstep(.05,.14,y));
  sky = mix(sky,vec3(.91,.43,.35),veil*(.22+.33*uSunlight));

  // Diffuse light in the mist above the river. Keep the same cloud
  // silhouettes as the sun breaks through, including in the reflection.
  vec3 overcast = mix(vec3(.39,.44,.55),vec3(.055,.14,.26),smoothstep(0.,.32,y));
  overcast += (streak-.5)*.21 + vec3(.35,.19,.075)*glow;
  overcast = mix(overcast,vec3(.12,.20,.34)+lit*.23*glow,edge*.65);
  overcast += vec3(.087,.050,.018)*halo + vec3(.103,.072,.032)*disc*(1.-.38*veil);
  return mix(overcast,sky,uSunlight);
}
`

// Pack two adjacent slices of a repeating 3D lattice into a 128 KiB texture.
// The hardware then interpolates four corners of each slice in a single tap.
export function cloudLattice(gl) {
  const texels = new Uint8Array(256 * 256 * 2)
  let seed = 8753
  for (let i = 0; i < texels.length; i += 2) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    texels[i] = seed >>> 24
  }
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const next = ((y + 17) & 255) * 256 + ((x + 37) & 255)
      texels[(y * 256 + x) * 2 + 1] = texels[next * 2]
    }
  }
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, 256, 256, 0,
    gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, texels)
  return texture
}

export const atmosphereGLSL = `
uniform sampler2D uNoise;

float noise3(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f*f*(3.-2.*f);
  vec2 uv = cell.xy + cell.z*vec2(37.,17.) + f.xy;
  vec2 pair = texture2D(uNoise,(uv+.5)/256.).ra;
  return mix(pair.x,pair.y,f.z);
}

float billows(vec3 p) {
  return .54*noise3(p) + .29*noise3(p*2.07) + .17*noise3(p*4.19);
}

// The shallow layer in front of the banks drifts apart around the dial.
// Anchor the break in world space so it frames the tower on narrow screens too.
vec4 riverMist(vec3 origin, vec3 ray, float seconds, float reveal) {
  float cover = 1.-smoothstep(.04,.46,reveal);
  if (cover <= 0.) return vec4(0.);
  vec3 clock = normalize(vec3(12.,21.2,-2.)-origin);
  vec3 gap = ray-clock;
  vec3 p = origin+ray*54.;
  vec3 q = p*vec3(.08,.145,.08)+seconds*vec3(.03,.05,-.27);
  float wisp = billows(q+.52*billows(q*.63));
  float fold = billows(q*2.24+3.2);
  float spread = length(gap*vec3(1.,1.3,1.)) + .25*(wisp-.5) + .095*(fold-.5);
  float bank = smoothstep(.022,.24,spread-reveal*.57);
  float density = cover*bank*(.50+.49*smoothstep(.24,.59,wisp));
  float rim = exp(-length(ray-vec3(${sunrise.join(",")}))*2.5);
  float light = clamp(.48+ray.y+.82*(wisp-.5)+.35*(fold-.5),0.,1.);
  vec3 fog = mix(vec3(.10,.19,.31),vec3(.56,.66,.75),light);
  fog += vec3(.48,.29,.14)*rim*(1.35-wisp);
  return vec4(fog*density,density);
}

vec4 flightClouds(vec3 origin, vec3 ray, float maxDistance, float seconds, float reveal) {
  // The flight passes through the gap between two low banks. Clip the
  // integration to the near side of Westminster and the top of the deck.
  float clearing = smoothstep(.16,.77,reveal);
  if (clearing >= 1. || ray.x <= .0) return vec4(0.);
  float stop = min(maxDistance, -origin.x/ray.x);
  if (ray.y > .001) stop = min(stop,(58.-origin.y)/ray.y);
  if (ray.y < -.001) stop = min(stop,(17.-origin.y)/ray.y);
  const float stepLength = 1.85;
  float jitter = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float distance = 14. + stepLength*jitter;
  float forward = pow(max(0.,ray.x),10.);
  vec4 result = vec4(0.);
  for (int i=0; i<56; i++) {
    if (distance >= stop || result.a > .99) break;
    vec3 p = origin + distance*ray;
    distance += stepLength;
    float across = dot(p.xz-vec2(12.,-2.),vec2(.438,.899));
    float side = sign(across);
    float wind = side * reveal * 27.;
    vec3 q = vec3(p.x, p.y*1.25, p.z-wind)*.126 + vec3(.08,-.04,-.12)*seconds;
    vec3 offset = vec3((p.x+46.)*.03,(p.y-31.+side*4.)*.083,
      (abs(across)-40.-abs(wind))*.036);
    float shape = 1.-length(offset);
    if (shape < -.65) continue;
    float field = billows(q);
    float density = shape + 2.05*(field-.5) + .21*(noise3(q*8.4)-.5);
    float amount = smoothstep(.03,.39,density);
    if (amount < .001) continue;
    // A second sample towards the sun puts cool shadows in the folds.
    float slope = field - billows(q+vec3(.59,.09,-.02));
    float light = clamp(.24+.049*(p.y-30.)+2.09*slope,0.,1.);
    float edge = (1.-amount)*(.6+.4*forward);
    vec3 tint = mix(vec3(.19,.24,.44),vec3(.80,.44,.43),light);
    tint += vec3(1.,.69,.40)*(edge*.81+forward*light*.43);
    float opacity = 1.-exp(-stepLength*amount*.16);
    result += (1.-result.a)*opacity*vec4(tint,1.);
  }
  vec3 silver = dot(result.rgb,vec3(.27,.58,.15))*vec3(.72,.90,1.04);
  result.rgb = mix(silver,result.rgb,uSunlight);
  vec4 mist = riverMist(origin,ray,seconds,reveal);
  return mist+(1.-mist.a)*result*(1.-clearing);
}
`
