// Bounded, front-to-back integration of a low cloud deck. All dimensions are
// in the same world units as London. Output RGB is premultiplied by opacity.
export const atmosphereGLSL = `
vec4 cloudCornerRandom(vec2 cell) {
  // Four independent lattice corners in a single vector.
  vec4 x = vec4(cell.x, cell.x + 1.0, cell.x, cell.x + 1.0);
  vec4 y = vec4(cell.y, cell.y, cell.y + 1.0, cell.y + 1.0);
  x = mod(x, 193.0);
  y = mod(y, 197.0);
  return fract((x * 0.0731 + y * 0.0593 + 0.1327)
    * fract(x * 0.2237 + y * 0.1831 + 0.4253) * 47.41);
}

// Value and its two analytic derivatives. The gradients light the billows
// without a second shadow march through the entire cloud.
vec3 cloudNoise(vec2 p) {
  vec2 f = fract(p);
  vec2 s = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 ds = 30.0 * f * f * (1.0 - f) * (1.0 - f);
  vec4 k = cloudCornerRandom(floor(p));
  vec2 rows = mix(k.xz, k.yw, s.x);
  return vec3(mix(rows.x, rows.y, s.y),
    ds.x * mix(k.y - k.x, k.w - k.z, s.y), ds.y * (rows.y - rows.x));
}

vec3 cloudRoll(vec3 p) {
  vec2 layer = vec2(31.0, 47.0) * floor(p.z);
  float f = fract(p.z);
  return mix(cloudNoise(p.xy + layer), cloudNoise(p.xy + layer + vec2(31.0, 47.0)),
    f * f * f * (f * (f * 6.0 - 15.0) + 10.0));
}

vec4 flightClouds(vec3 origin, vec3 ray, float maxDistance, float seconds, float reveal) {
  // Upper and lower bounds include the feathered edges. Near-horizontal rays
  // are valid when seen from inside the deck or after the camera slips below.
  float start = 0.0;
  float end = 280.0;
  float clearing = smoothstep(0.18, 1.0, reveal);
  float lowSky = 1.0 - smoothstep(0.02, 0.17, ray.y);
  float veil = mix(1.0, 0.45 * lowSky, clearing);
  if (veil < 0.002) return vec4(0.0);
  float deckTop = mix(67.0, 41.0, clearing);
  if (abs(ray.y) < 0.0005) {
    if (origin.y < 17.0 || origin.y > deckTop) return vec4(0.0);
  } else {
    float a = (17.0 - origin.y) / ray.y;
    float b = (deckTop - origin.y) / ray.y;
    start = max(0.0, min(a, b));
    end = min(end, max(a, b));
  }
  const vec2 right = vec2(0.392, 0.920);
  const vec2 forward = vec2(-0.920, 0.392);
  float downwind = dot(origin.xz - vec2(12.0, 7.0), forward);
  float windRay = dot(ray.xz, forward);
  // Stop at the far edge of the local weather front. Long grazing rays then
  // spend their samples around actual billows rather than distant clear air.
  if (abs(windRay) > 0.001) {
    float a = (-106.0 - downwind) / windRay;
    float b = (223.0 - downwind) / windRay;
    start = max(start, min(a, b));
    end = min(end, max(a, b));
  }
  float stop = min(end, maxDistance);
  if (stop <= start) return vec4(0.0);

  // Fixed world-space spacing keeps the samples aligned between neighbouring
  // rays when the far boundary shifts sharply with elevation near the horizon.
  // The 32 intervals together cover 282.88 units, beyond the 280-unit cutoff.
  const int samples = 32;
  float phase = 0.48 + 0.04 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float distance = start;
  const mat2 rotate = mat2(0.80, 0.60, -0.60, 0.80);
  vec4 result = vec4(0.0);

  for (int i = 0; i < samples; ++i) {
    if (distance >= stop) break;
    float stepLength = 4.5 + 0.28 * float(i);
    float span = min(stepLength, stop - distance);
    vec3 p = origin + (distance + span * phase) * ray;
    vec2 offset = p.xz - vec2(12.0, 7.0);
    vec2 local = vec2(dot(offset, right), dot(offset, forward));
    // Two unequal wind fields pull apart along the flight path. The opening
    // first appears between the layers rather than as a circular hole in one.
    float bend = 5.4 * sin(local.y * 0.038 + 0.5) + 0.09 * (local.y - 58.0);
    float crosswind = local.x - bend;
    float windSplit = smoothstep(-28.0, 31.0, crosswind) * 2.0 - 1.0;
    vec2 flow = local - vec2(windSplit * reveal * 34.0 + seconds * 0.16, seconds * 0.12);
    vec3 broad = cloudNoise(flow * 0.029 + vec2(7.36, 19.42));
    vec3 roll = cloudRoll(vec3(rotate * flow * 0.068 + vec2(14.17, 4.75), p.y * 0.056));
    roll = mix(roll, vec3(0.5, 0.0, 0.0), 0.4 * smoothstep(3.0, 12.0, stepLength));
    float corridor = length(vec2(crosswind, 0.54 * (local.y - 59.0)) + (broad.yz * 3.2));
    float bank = smoothstep(7.0 + 75.0 * reveal, 26.0 + 77.0 * reveal,
      corridor + 11.0 * (roll.x - 0.5));
    bank *= smoothstep(-106.0, -19.0, local.y + 13.0 * (broad.x - 0.5))
      * (1.0 - smoothstep(160.0, 223.0, local.y));
    // A break in the trailing edge follows the sightline from the initial
    // approach to Elizabeth Tower. It stays in world space as the plane descends.
    vec2 fromClock = p.xz - vec2(12.0, -2.0);
    float upstream = dot(fromClock, vec2(-0.865, 0.502));
    float across = dot(fromClock, vec2(0.502, 0.865));
    float height = p.y - (21.2 + upstream * 0.264);
    vec2 fold = vec2(across + 2.7 * (roll.x - 0.5), height + 3.2 * (broad.x - 0.5));
    float opening = smoothstep(0.20, 1.35, length(fold / vec2(15.0, 9.0)));
    bank *= mix(0.035 + 0.965 * opening, 1.0, smoothstep(0.18, 0.72, reveal));
    // Only low, separate pockets linger along the distant skyline. This
    // leaves both the central view and the open sky above them transparent.
    vec2 west = (local - vec2(-65.0, -43.0)) / vec2(47.0, 47.0);
    vec2 east = (local - vec2(107.0, -70.0)) / vec2(39.0, 36.0);
    float pockets = 1.0 - smoothstep(0.15, 1.65, min(dot(west, west), dot(east, east)));
    bank *= mix(1.0, pockets * 0.68, clearing);

    if (bank > 0.001) {
      vec2 fineCoord = rotate * (rotate * flow) * 0.177 + vec2(-p.y * 0.071, p.y * 0.093);
      float fine = mix(cloudNoise(fineCoord + vec2(2.3, 9.7)).x, 0.5, smoothstep(2.0, 12.0, stepLength));
      float weather = 0.67 * broad.x + 0.33 * roll.x;
      float base = 22.5 + 8.0 * broad.x + 5.5 * roll.x;
      float top = base + mix(5.0, 1.0, clearing)
        + mix(27.0, 6.0, clearing) * smoothstep(0.22, 0.78, weather);
      float edge = min((p.y - base) * 0.94, top - p.y);
      float grain = 5.0 * (roll.x - 0.5) + 4.1 * (fine - 0.5);
      float presence = smoothstep(-6.5, 4.5, edge + grain)
        * smoothstep(0.19, 0.54, weather + 0.13 * (fine - 0.5));
      float density = presence * bank;
      // A thin extension of the same field leaves a lighter wisp on the lee side.
      float fringe = smoothstep(-8.0, 3.0, edge + 4.4 * (fine - 0.5))
        * (0.045 + 0.08 * roll.x) * bank;
      float opacity = 1.0 - exp2(-span * (density * 0.083 + fringe * 0.025));

      float depth = clamp((top - p.y) / max(top - base, 1.0), 0.0, 1.0);
      vec2 grad = 0.59 * broad.yz + 0.48 * (roll.yz * rotate);
      // The sun grazes the deck from the west. Upper shoulders catch gold,
      // the inner folds carry cool skylight, and thin edges transmit the sun.
      float facing = clamp(0.56 + 0.40 * dot(grad, vec2(0.86, -0.50)), 0.0, 1.0);
      float glow = clamp(0.64 * (1.0 - depth) + 0.35 * facing
        + 0.24 * (1.0 - density) - 0.10, 0.0, 1.0);
      vec3 light = mix(vec3(0.55, 0.585, 0.705), vec3(1.0, 0.834, 0.705), glow);
      float silver = pow(max(0.0, 1.0 - depth), 3.0) * (0.35 + 0.65 * facing);
      light = mix(light, vec3(1.0, 0.942, 0.833), silver * 0.74);
      float contribution = (1.0 - result.a) * opacity;
      result += vec4(light, 1.0) * contribution;
      if (result.a > 0.985) break;
    }
    distance += stepLength;
  }
  return result * veil;
}
`
