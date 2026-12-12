// World-space surface materials shared by the city and its reflection pass.
export const surfaceGLSL = `
uniform vec4 uFerryStern, uFerryTrail;

float surfHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}

// At a shallow angle a pixel can cover several wavelengths along the river.
// Filter each crest against that footprint before using it to steer a reflection.
float surfWaterFootprint(vec3 viewDir, float eyeHeight, float invHeight) {
  return abs(eyeHeight) * invHeight * 0.94 / max(0.0015, viewDir.y * viewDir.y);
}

vec2 surfWaveSlope(vec2 p, float t, float footprint) {
  float wind = 0.66 * sin(dot(p, vec2(0.28, -0.14)) - t * 0.17)
             + 0.47 * sin(dot(p, vec2(0.15, 0.32)) + t * 0.12);
  vec4 rate = vec4(1.62, 3.87, 6.58, 9.31);
  vec4 band = 1.0 - smoothstep(vec4(0.78), vec4(2.85), rate * footprint);
  vec4 phase = vec4(dot(p, vec2(1.59, 0.32)), dot(p, vec2(3.74, -0.97)),
                    dot(p, vec2(5.94, 2.86)), dot(p, vec2(-2.76, 8.89)));
  vec4 wave = sin(phase + vec4(0.8, 1.18, -1.27, 1.54) * wind
                      + vec4(-0.46, 0.80, -1.02, 0.96) * t) * band;
  // Crests cross the line of travel. The shorter crosswind set keeps them
  // from becoming parallel furrows, especially looking east along the Thames.
  return vec2(dot(wave, vec4(0.013, 0.022, 0.019, -0.007)),
              dot(wave, vec4(0.004, -0.009, 0.010, 0.016)));
}

vec2 surfRippleSlope(vec2 p, float t) {
  return surfWaveSlope(p, t, 0.08);
}

vec2 surfScreenWarp(vec2 slope, vec3 v, vec2 invResolution) {
  vec2 along = v.xz / max(0.04, length(v.xz));
  vec2 across = vec2(along.y, -along.x);
  return vec2(dot(slope, across) * 45.0, dot(slope, along) * 73.0) * invResolution;
}

vec2 surfMirrorWarp(vec2 xz, vec3 v, float seconds, vec2 invResolution, float eyeHeight) {
  float footprint = surfWaterFootprint(v, eyeHeight, invResolution.y);
  return surfScreenWarp(surfWaveSlope(xz, seconds, footprint), v, invResolution);
}

float surfBankBend(float x) {
  return 33.0 * smoothstep(96.0, 236.0, x) - 12.0 * smoothstep(298.0, 448.0, x);
}

float surfGlint(vec2 error, vec2 tangent, vec2 across, float run) {
  vec2 d = vec2(dot(error, tangent) / (0.50 + 0.057 * run),
                dot(error, across) / (0.20 + 0.008 * run));
  float lobe = 1.0 / (1.0 + dot(d, d));
  return lobe * lobe;
}

// Intersect a gently tilted reflection ray with the height of a light. This
// remains well-conditioned at a bend or when looking almost along a quayside.
float surfQuayRow(vec3 p, vec3 ray, float height, float z, float start, float period, float extent) {
  float run = height / max(0.050, ray.y);
  vec2 source = p.xz + ray.xz * run;
  vec2 tangent = ray.xz / max(0.05, length(ray.xz));
  vec2 across = vec2(-tangent.y, tangent.x);
  vec2 error = vec2((fract((source.x - start) / period + 0.5) - 0.5) * period,
                    source.y - z - surfBankBend(source.x));
  float light = surfGlint(error, tangent, across, run);
  // Near-grazing views can collect a contribution from the next lamp.
  error.x -= sign(error.x) * period;
  light += surfGlint(error, tangent, across, run);
  return light * (1.0 - smoothstep(extent, extent + 3.0, abs(source.x - start - extent)))
               / (1.0 + 0.018 * run);
}

vec3 surfThames(vec3 p, vec3 v, float seconds, float footprint, vec2 slope) {
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float fresnel = 0.024 + 0.976 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  float localZ = p.z - surfBankBend(p.x);
  float distanceN = abs(localZ - 1.67), distanceS = abs(localZ - 31.6);
  float shore = 1.0 - smoothstep(0.0, 3.7, min(distanceN, distanceS));
  float facet = clamp(0.5 + dot(slope, vec2(8.2, 4.8)), 0.0, 1.0);
  vec3 body = mix(vec3(0.044, 0.120, 0.148), vec3(0.069, 0.168, 0.181), shore);
  vec3 sky = mix(vec3(0.266, 0.345, 0.414), vec3(0.389, 0.47, 0.51), facet);
  vec3 color = mix(body, sky, 0.11 + 0.68 * fresnel);

  vec3 lightRay = reflect(-v, normalize(vec3(-slope.x * 0.53, 1.0, -slope.y * 0.53)));
  float lamps = surfQuayRow(p, lightRay, 3.35, 1.67, -114.0, 6.0, 117.0)
              + surfQuayRow(p, lightRay, 3.65, 31.6, -111.0, 8.0, 116.0);
  float silk = sin(10.54 * p.x - 1.71 * p.z - seconds * 0.93 + 15.7 * slope.y)
    * (1.0 - smoothstep(0.85, 2.82, footprint * 10.68));
  float glint = 0.78 + 0.32 * facet + 0.12 * silk;
  color += vec3(0.66, 0.405, 0.173) * lamps * glint;
  color += vec3(0.014, 0.023, 0.026) * (facet - 0.46 + 0.19 * silk);

  float eyeX = (p.x - 48.8) / (4.5 + distanceS * 0.17);
  float eyeGlow = (1.0 - smoothstep(0.0, 10.0, distanceS)) / (1.0 + eyeX * eyeX);
  color += vec3(0.049, 0.094, 0.12) * eyeGlow * (0.26 + 0.74 * facet);
  if (abs(p.x - 34.0) < 7.0) {
    float pierZ = (fract((localZ - 2.0) / 7.0 + 0.5) - 0.5) * 7.0;
    float pier = length(vec2(0.73 * (p.x - 34.0), pierZ));
    float rings = 0.5 + 0.5 * sin(5.7 * pier - seconds * 0.77 + 0.56 * facet);
    color += vec3(0.019, 0.035, 0.034) * rings * (1.0 - smoothstep(0.7, 3.4, pier))
      * (1.0 - smoothstep(0.22, 0.76, footprint));
  }
  vec2 fromStern = p.xz - uFerryStern.xy;
  vec2 side = vec2(-uFerryStern.w, uFerryStern.z);
  float trail = -dot(fromStern, uFerryStern.zw);
  float trailLength = uFerryTrail.z, washStrength = uFerryTrail.w;
  if (washStrength > 0.001 && trail > 0.0 && trail < trailLength) {
    // The wake follows the ship's course through the turn into the landing.
    float along = trail / trailLength;
    float curve = dot(uFerryTrail.xy - uFerryStern.xy, side) * along * along;
    float across = abs(dot(fromStern, side) - curve);
    float local = across - (0.49 + mix(0.045, 0.205, washStrength) * trail);
    float width = 0.16 + 0.021 * trail + min(0.18, footprint * 0.38);
    float wake = 1.0 - smoothstep(0.0, width, abs(local));
    float wash = (1.0 - smoothstep(0.12, 0.74 + trail * 0.061, across)) * 0.24;
    float ribs = 0.62 + 0.38 * sin(trail * 3.10 - across * 2.42 - 0.47 * seconds);
    color = mix(color, vec3(0.51, 0.57, 0.56), (wake * ribs + wash) * (0.24 + 0.22 * facet)
      * smoothstep(0.0, 0.8, trail) * (1.0 - smoothstep(0.22, 1.0, along)) * washStrength);
  }
  return color;
}

void thamesMaterial(vec3 p, vec3 v, float seconds, vec2 invResolution, float eyeHeight,
                    out vec3 color, out vec2 mirrorWarp) {
  float footprint = surfWaterFootprint(v, eyeHeight, invResolution.y);
  vec2 slope = surfWaveSlope(p.xz, seconds, footprint);
  mirrorWarp = surfScreenWarp(slope, v, invResolution);
  color = surfThames(p, v, seconds, footprint, slope);
}

vec3 thamesSurface(vec3 p, vec3 v, float seconds) {
  float footprint = surfWaterFootprint(v, 18.0, 1.0 / 800.0);
  return surfThames(p, v, seconds, footprint, surfWaveSlope(p.xz, seconds, footprint));
}

// Box-filter a repeating strip. Include the adjacent cell when the pixel
// straddles a boundary; at one full period the result is its exact coverage.
vec2 surfStripCoverage(vec2 cell, vec2 radius, vec2 span) {
  vec2 dist = abs(fract(cell + 0.5) - 0.5);
  vec2 reach = radius + 0.5 * span;
  return (clamp(reach - dist, vec2(0.0), min(2.0 * radius, span))
    + max(reach - (1.0 - dist), vec2(0.0))) / span;
}

float surfNoise(vec2 p) {
  vec2 tile = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfHash(tile), surfHash(tile + vec2(1.0, 0.0)), f.x),
             mix(surfHash(tile + vec2(0.0, 1.0)), surfHash(tile + 1.0), f.x), f.y);
}

float surfWetness(vec2 p) {
  float broken = surfNoise(p * vec2(0.29, 0.44) + vec2(5.0, 8.0));
  float broad = surfNoise(p * vec2(0.065, 0.11));
  return smoothstep(0.37, 0.73, broad * 0.64 + broken * 0.36);
}

void surfGround(vec3 base, vec2 p, bool flags, out vec3 albedo, out vec3 sheen) {
  float wet = surfWetness(p);
  float grit = surfNoise(p * 4.0) - 0.5;
  float fleck = surfHash(floor(p * 8.0)) - 0.5;
  albedo = base * (0.99 + 0.12 * grit + 0.035 * fleck - 0.24 * wet);
  sheen = vec3(0.020, 0.030, 0.044) * wet * (0.76 + 0.48 * grit);
  if (flags) {
    // Staggered flagstones with slightly different pore density per stone.
    vec2 slabs = p / vec2(1.42, 0.84);
    slabs.x += 0.5 * mod(floor(slabs.y), 2.0);
    vec2 edge = abs(fract(slabs) - 0.5);
    float grout = smoothstep(0.43, 0.498, max(edge.x, edge.y));
    float stone = surfHash(floor(slabs));
    albedo *= 0.955 + 0.095 * stone - (0.18 + 0.07 * wet) * grout;
    sheen *= 1.0 - grout * 0.45;
  }
}

void facadeMaterial(vec3 base, vec3 p, vec3 n, vec3 view, float seconds, out vec3 albedo, out vec3 emission) {
  albedo = base;
  emission = vec3(0.0);

  // Tagged wall colors are assigned only to appropriate city geometry. Historic
  // landmarks, vehicle bodies, greenery, trim, and premodelled windows keep
  // their own materials. On angled slate faces only the tile lap catches light.
  vec3 pigment = floor(base * 255.0 + 0.5);
  float tag = pigment.b;
  if (all(equal(pigment, vec3(38.,56.,61.)))) {
    // Individual pools of lamplight behind the Palace's stone tracery.
    float bay = floor((p.x+27.82)/3.05);
    float warmth = surfHash(vec2(bay, floor(p.y/3.)));
    float lit = .07 + .78*smoothstep(.34,.76,warmth);
    emission = vec3(.86,.48,.12)*lit*(.94+.06*sin(p.y*2.8));
    return;
  }
  bool paving = all(equal(pigment, vec3(100.0,106.0,107.0)));
  bool asphalt = all(equal(pigment, vec3(50.0,61.0,70.0)));
  if (n.y > 0.75 && (paving || asphalt)) {
    surfGround(base, p.xz, paving, albedo, emission);
    // Only the asphalt deck and its approaches receive the dipped beams.
    if (asphalt && abs(p.x - 34.0) < 2.93 && p.z > -12.0 && p.z < 44.0 && p.y > 0.9) {
      vec2 fromNose = p.xz - uBusFront.xy;
      float ahead = dot(fromNose, uBusFront.zw);
      if (ahead > 0.0 && ahead < 7.0) {
        float across = dot(fromNose, vec2(uBusFront.w, -uBusFront.z));
        vec2 lobes = (across + vec2(-0.47, 0.47)) / (0.29 + 0.15 * ahead);
        vec2 beams = 1.0 - smoothstep(vec2(0.0), vec2(1.0), abs(lobes));
        float reach = smoothstep(0.0, 1.15, ahead) * (1.0 - smoothstep(1.3, 7.0, ahead));
        float wetSheen = 0.76 + 6.0 * emission.b;
        emission += vec3(0.49, 0.42, 0.29) * dot(beams, vec2(1.0)) * reach * wetSheen;
      }
    }
    return;
  }
  if (tag == 59.0 && base.g > base.r && base.g > base.b) {
    // World-locked clusters move continuously across the smooth crown normals.
    vec2 leaves = p.xz + p.y * vec2(0.56, 0.79);
    float clump = surfNoise(leaves * 1.72);
    float leaf = surfNoise(leaves * 4.08 + clump);
    float fleck = surfHash(floor(leaves * 8.9)) - 0.5;
    float transmission = clamp(0.48 + 0.29 * n.y + 0.18 * n.x - 0.20 * n.z, 0.0, 1.0);
    albedo *= 0.74 + 0.31 * clump + 0.18 * leaf + 0.055 * fleck;
    albedo += vec3(0.032, 0.048, 0.013) * transmission * smoothstep(0.45, 0.83, leaf);
    return;
  }
  if (tag == 62.0 && n.y > 0.94 && p.y > 2.6) {
    float film = surfWetness(p.xz);
    float aggregate = surfNoise(p.xz * 3.8);
    float lap = smoothstep(0.922, 0.984, fract((p.x + 0.31 * p.z) / 1.3));
    albedo *= 0.93 + aggregate * 0.13 - 0.15 * film - 0.059 * lap;
    emission = vec3(0.014, 0.024, 0.032) * film;
    return;
  }
  bool brick = tag == 77.0, ashlar = tag == 129.0, glass = tag == 111.0;
  if (abs(n.y) > 0.35 || !(brick || ashlar || glass) || p.y < 0.82) {
    bool slate = n.y > 0.27 && n.y < 0.98 && base.b > base.r + 0.018
      && base.b < 0.59 && base.g > base.r && abs(base.g - base.b) < 0.105;
    if ((tag == 74.0 && p.y > 2.6 && n.y > 0.26) || slate) {
      float slope = length(n.xz);
      vec2 tangent = slope > 0.02 ? vec2(n.z, -n.x) / slope : vec2(1.0, 0.0);
      float run = dot(p.xz, tangent);
      float rise = slope > 0.04 ? p.y / max(0.17, slope) : p.z;
      vec2 tile = vec2(run / 0.78, rise / 0.46);
      tile.x += 0.5 * mod(floor(tile.y), 2.0);
      vec2 edges = abs(fract(tile) - 0.5);
      float joint = smoothstep(0.40, 0.495, max(edges.x, edges.y));
      float lip = smoothstep(0.72, 0.93, fract(tile.y)) - smoothstep(0.94, 1.0, fract(tile.y));
      albedo *= 0.95 + 0.089 * surfHash(floor(tile)) + 0.066 * lip - 0.11 * joint;
    } else if (abs(n.y) < 0.28 && (all(equal(pigment, vec3(170.0,150.0,122.0)))
          || all(equal(pigment, vec3(208.0,185.0,146.0)))
          || all(equal(pigment, vec3(130.0,116.0,97.0))))) {
      // The three Westminster stone pigments share shallow, staggered joints.
      // Its pointed windows and clock faces are separately modelled.
      float run = dot(p.xz, normalize(vec2(n.z, -n.x)));
      vec2 cut = vec2(run / 1.05, p.y / 0.405);
      cut.x += mod(floor(cut.y), 2.0) * 0.5;
      vec2 edge = abs(fract(cut) - 0.5);
      float joint = smoothstep(0.37, 0.50, max(edge.x,edge.y));
      albedo *= 0.986 + 0.030 * surfHash(floor(cut)) - 0.058 * joint;
    }
    return;
  }

  vec2 wallN = normalize(n.xz);
  vec2 tangent = vec2(wallN.y, -wallN.x);
  float along = dot(p.xz, tangent);
  // World-space size of one framebuffer pixel. Account for foreshortening
  // along each wall axis, including the lower-resolution reflection pass.
  float pixel = 2.0 * length(uRayY) * uInvSize.y / gl_FragCoord.w;
  vec2 footprint = pixel * (1.0 + abs(vec2(dot(view.xz, tangent), view.y))
    / max(0.08, abs(dot(view.xz, wallN))));
  // The plane offset also stays constant up inclined curtain walls.
  float plane = glass ? dot(p, n) : dot(p.xz, wallN);
  float wallID = floor(plane + 0.123) + tag;
  float wallSeed = surfHash(vec2(wallID, floor(wallN.x * 3.0 + 0.5)));
  vec2 uv = vec2(along, p.y - 0.82);
  vec2 bay = brick ? vec2(2.14, 1.72) : (ashlar ? vec2(2.34, 1.86) : vec2(1.23, 1.45));
  vec2 baySpan = footprint / bay;
  vec2 span = clamp(baySpan, 0.035, 1.0);
  float unresolved = smoothstep(0.25, 1.0, max(span.x, span.y));
  vec2 lattice = uv / bay + vec2(wallSeed, 0.0);
  vec2 index = floor(lattice);
  vec2 cell = fract(lattice) - vec2(0.5, 0.54);
  vec2 opening = brick ? vec2(0.231, 0.304) : (ashlar ? vec2(0.29, 0.319) : vec2(0.469, 0.433));

  if (!glass) {
    vec2 block = brick ? vec2(0.52, 0.225) : vec2(1.13, 0.47);
    vec2 blockSpan = footprint / block;
    float detail = 1.0 - smoothstep(0.15, 0.8, max(blockSpan.x, blockSpan.y));
    float mortar = 0.20, face = 0.50;
    if (detail > 0.0) {
      vec2 blocks = uv / block;
      blocks.x += mod(floor(blocks.y), 2.0) * 0.5;
      vec2 joints = abs(fract(blocks) - 0.5);
      mortar = mix(mortar, smoothstep(0.395, 0.497, max(joints.x, joints.y)), detail);
      face = mix(face, surfHash(floor(blocks) + wallSeed), detail);
    }
    float damp = 1.0 - smoothstep(0.0, 1.65, uv.y + 0.35 * wallSeed);
    albedo *= (brick ? 0.958 : 0.977) + (brick ? 0.084 : 0.046) * face - 0.065 * damp;
    albedo = mix(albedo, brick ? vec3(0.47, 0.45, 0.42) : base * 0.78, mortar * 0.16);
  }
  vec2 outer = surfStripCoverage(cell, opening + 0.025, span);
  vec2 inner = surfStripCoverage(cell, opening, span);
  float surround = outer.x * outer.y, pane = inner.x * inner.y;
  vec3 frameColor = glass ? vec3(0.20, 0.255, 0.28) : base * (ashlar ? 0.81 : 0.58);
  albedo = mix(albedo, frameColor, surround);
  vec2 bars = surfStripCoverage(cell - vec2(0.0, glass ? 0.20 : 0.018), vec2(0.0175, 0.023), span);
  float clear = pane * (1.0 - 0.57 * max(bars.x, bars.y));
  if (glass) {
    // The broad reflection across the panes follows the same light as the river.
    vec3 ray = reflect(-view, n);
    float east = smoothstep(-0.48, 0.64, dot(ray.xz, sunrise.xz));
    float horizon = 1.0 - smoothstep(0.08, 0.47, abs(ray.y + 0.055 * ray.z));
    vec3 sky = mix(vec3(0.24, 0.36, 0.50), vec3(0.74, 0.49, 0.39), east * horizon * uSunlight);
    float skyVisible = smoothstep(-0.14, 0.10, ray.y - 0.035 * dot(ray.xz, vec2(0.82, 0.57)));
    float grazing = 1.0 - abs(dot(n, view));
    albedo = mix(albedo, base * 0.38, clear);
    emission = sky * clear * (0.12 + 0.39 * skyVisible) * (0.70 + 0.30 * grazing * grazing);

    // A tenant occupies several adjacent bays. On closed floors only sky remains.
    float floorSeed = surfHash(vec2(index.y, wallSeed * 37.0));
    float suiteWidth = 3.0 + floor(floorSeed * 3.0);
    float suiteIndex = floor((index.x + floorSeed * 7.0) / suiteWidth);
    float suite = surfHash(vec2(suiteIndex + wallID, index.y + wallSeed));
    float lit = smoothstep(0.34, 0.43, floorSeed) * smoothstep(0.51, 0.59, suite);
    // Occasionally the lights fade across a whole suite as its occupants leave.
    if (suite > 0.965) lit *= smoothstep(-0.49, 0.49, sin(seconds * 0.042 + floorSeed * 97.0));
    float blinds = mix(0.76, 1.0, fract(index.x * 0.38197 + suite));
    float warm = smoothstep(0.18, 0.52, fract(suite * 5.67 + floorSeed));
    vec3 interior = mix(vec3(0.25, 0.33, 0.36), vec3(0.59, 0.37, 0.22), warm);
    vec2 suiteSpan = vec2(baySpan.x / suiteWidth, baySpan.y);
    float blend = smoothstep(0.33, 1.15, max(suiteSpan.x, suiteSpan.y));
    emission += clear * mix(interior * lit * blinds, vec3(0.125, 0.09, 0.068), blend) * 0.65;
    return;
  }

  float room = surfHash(index + vec2(wallID, wallSeed * 23.0));
  float occupant = surfHash(index.yx + vec2(71.0 + wallSeed, wallID * 0.73));
  float skyLight = clamp(0.46 + 0.23 * wallN.x + (1.0 - unresolved) * (0.22 * (room - 0.5) + 0.21 * cell.y), 0.0, 1.0);
  vec3 glazing = mix(vec3(0.085, 0.124, 0.156), vec3(0.29, 0.38, 0.405), skyLight);
  albedo = mix(albedo, glazing, clear);

  // Occupancy stays stable for most rooms. A small fraction changes gradually;
  // blinds cast different silhouettes, so occupied rooms do not form a grid of
  // identical orange squares. The emission is deliberately independent of sun.
  float lit = smoothstep(brick ? 0.64 : 0.60, brick ? 0.68 : 0.65, room);
  if (occupant > 0.937) lit *= smoothstep(-0.49, 0.49, sin(seconds * 0.042 + room * 97.0));
  float blind = smoothstep(0.21 - 0.42 * occupant, 0.31 - 0.42 * occupant, cell.y);
  float side = 1.0 - 0.28 * smoothstep(0.07, 0.19, abs(cell.x - 0.16 * (occupant - 0.5)));
  float curtain = (1.0 - blind * (0.19 + 0.54 * occupant)) * side;
  vec3 warm = mix(vec3(0.69, 0.33, 0.125), vec3(0.95, 0.70, 0.40), occupant);
  vec3 cool = mix(vec3(0.29, 0.46, 0.55), vec3(0.62, 0.71, 0.67), room);
  vec3 interior = mix(warm, cool, smoothstep(0.81, 0.92, occupant));
  // When a pixel covers a window bay, preserve the mean light of occupied
  // rooms instead of picking a different bright or dark room on every frame.
  vec3 meanInterior = vec3(0.20, 0.13, 0.075);
  emission = mix(interior * lit * curtain, meanInterior, unresolved) * clear * 0.85;
}

vec3 facadeSurface(vec3 base, vec3 p, vec3 n) {
  vec3 albedo, emission;
  facadeMaterial(base, p, n, n, 0.0, albedo, emission);
  return albedo;
}

vec3 facadeEmission(vec3 base, vec3 p, vec3 n, float seconds) {
  vec3 albedo, emission;
  facadeMaterial(base, p, n, n, seconds, albedo, emission);
  return emission;
}
`
