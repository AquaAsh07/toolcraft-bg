/**
 * Shader sources for the Chromaflow background chain. Kept in their own module
 * so each GPU pass stays readable without burying the renderer in GLSL.
 */

export const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const NOISE_FUNCTIONS = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rotation = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amplitude * vnoise(p);
    p = rotation * p * 2.03;
    amplitude *= 0.5;
  }
  return value;
}

`;

const PALETTE_FUNCTIONS = `
vec3 paletteColor(int index) {
  if (index == 0) return uAccent0;
  if (index == 1) return uAccent1;
  if (index == 2) return uAccent2;
  if (index == 3) return uAccent3;
  if (index == 4) return uAccent4;
  if (index == 5) return uAccent5;
  if (index == 6) return uAccent6;
  return uAccent7;
}

vec3 accent(float t) {
  t = clamp(t, 0.0, 0.9999) * float(uAccentCount - 1);
  int lower = int(floor(t));
  int upper = min(lower + 1, uAccentCount - 1);
  return mix(paletteColor(lower), paletteColor(upper), fract(t));
}
`;

export const SCENE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uResolution;
uniform float uPhase;
uniform float uTime;
uniform float uRandom;
uniform int uPreset;
uniform int uAccentCount;
uniform vec3 uAccent0;
uniform vec3 uAccent1;
uniform vec3 uAccent2;
uniform vec3 uAccent3;
uniform vec3 uAccent4;
uniform vec3 uAccent5;
uniform vec3 uAccent6;
uniform vec3 uAccent7;
uniform vec3 uBase;
uniform float uScale;
uniform float uFlow;
uniform float uDistortion;
uniform float uWarp;
uniform float uRays;
uniform float uSoftness;
${NOISE_FUNCTIONS}${PALETTE_FUNCTIONS}

const float TAU = 6.28318530718;

float angleOf(vec2 p) {
  return atan(p.y, p.x) / TAU + 0.5;
}

/* Domain-warped flow field that gives every preset its silk-like grain. */
vec2 flowField(vec2 p, float t) {
  vec2 warp = vec2(
    fbm(p * 1.35 + vec2(0.0, t * 1.7)),
    fbm(p * 1.35 + vec2(5.2, -t * 1.3) + 17.0)
  ) - 0.5;
  return p + warp * (0.9 + uDistortion * 5.5);
}

vec3 plasma(vec2 p, float t) {
  /* Silk: layered ridged folds warped by a slow flow field. */
  vec2 q = flowField(vec2(p.x * (0.7 + uScale * 0.5), p.y * (1.25 + uScale * 0.8)), t);
  float foldA = sin(q.x * 2.1 + sin(q.y * 1.4 + t * TAU) * 1.5);
  float foldB = sin(q.y * 3.4 - t * TAU * 1.3 + cos(q.x * 1.7) * 1.2);
  float foldC = sin((q.x * 0.6 - q.y) * 5.0 + t * TAU * 2.0);
  float folds = foldA * 0.5 + foldB * 0.34 + foldC * 0.16;
  float ridges = 1.0 - abs(folds);
  float wrinkle = fbm(q * 2.2 + folds * 0.7);
  float sheen = pow(ridges, 3.4) * (0.55 + wrinkle * 0.95);

  vec3 shadow = uBase * (0.55 + 0.4 * uFlow);
  vec3 silk = accent(clamp(0.44 + folds * 0.3 + wrinkle * 0.26, 0.0, 1.0)) * 0.62;
  vec3 color = shadow + silk * sheen * 1.25;
  color += accent(0.94) * pow(ridges, 16.0) * 0.4;
  return color;
}

vec3 aurora(vec2 p, float t) {
  float curtain = 0.0;
  float hot = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float offset = (fi - 1.5) * 0.42;
    float wave = sin(p.x * (1.1 + fi * 0.35) + t * TAU * (0.6 + fi * 0.2)) * 0.26;
    float line = p.y * (1.0 + fi * 0.25) + offset + wave
      + (fbm(vec2(p.x * 1.6 + fi * 4.0, t * 2.0)) - 0.5) * (0.5 + uDistortion * 2.6);
    float width = 0.045 + uSoftness * 0.10 + fi * 0.012;
    float body = exp(-abs(line) / width);
    float streak = pow(0.5 + 0.5 * fbm(vec2(p.x * 9.0 + fi * 2.0, p.y * 1.4 - t * 3.0)), 2.0);
    curtain += body * (0.35 + 0.85 * streak);
    hot += body * body * body;
  }
  vec3 color = accent(clamp(0.1 + hot * 0.75 + uFlow * 0.15, 0.0, 1.0)) * curtain;
  color += accent(0.9) * hot * 0.55;
  color += uBase * (0.08 + 0.1 * (1.0 - abs(p.y)));
  return color;
}

vec3 liquid(vec2 p, float t) {
  vec2 q = p;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(
      sin(q.y * (1.7 + fi) + t * TAU * (0.5 + fi * 0.2) + fi * 1.7),
      cos(q.x * (2.1 + fi) + t * TAU * (0.62 + fi * 0.17) + fi * 2.3)
    ) * (0.18 + uDistortion * 0.75) / (fi + 1.0);
  }
  float metal = fbm(q * (1.1 + uWarp * 1.8) + t * 1.5);
  float ridge = abs(sin((metal * 2.4 + length(q) * 0.5) * (5.0 + uRays * 6.0)));
  ridge = pow(1.0 - ridge, 4.0 + (1.0 - uSoftness) * 7.0);
  float ramp = clamp(metal * 1.15 + ridge * 0.35, 0.0, 1.0);
  vec3 shadow = mix(uBase * 1.2, accent(0.95), 0.32);
  vec3 crest = mix(accent(0.55), vec3(1.0), 0.42);
  vec3 sheen = mix(shadow, crest, smoothstep(0.05, 0.7, ramp));
  sheen *= 0.05 + 1.5 * pow(ridge, 1.5);
  sheen += crest * pow(ridge, 7.0) * 1.6;
  sheen += accent(0.15) * 0.04;
  return sheen;
}

vec3 nebula(vec2 p, float t) {
  vec2 drift = vec2(cos(t * TAU) * 0.2, sin(t * TAU) * 0.15);
  vec2 q = p + (vec2(fbm(p * 0.6 + t * 0.2), fbm(p * 0.6 + 9.1 - t * 0.16)) - 0.5)
    * (1.4 + uDistortion * 3.0);

  /* Billowing clouds from one octave stack, remapped to keep empty sky dark. */
  float billow = fbm(q * 1.15 + drift);
  float detail = fbm(q * 3.1 - drift * 1.4);
  float gas = clamp((billow * 1.15 + detail * 0.3 - 0.72) / 0.2, 0.0, 1.0);

  float rim = pow(1.0 - abs(detail - 0.5) * 2.0, 16.0) * gas;
  float core = exp(-length(q - vec2(0.1, -0.02)) * (4.4 - uScale * 1.0));

  vec3 color = uBase * 0.9;
  color += accent(0.62) * pow(gas, 1.4) * 0.42;
  color += accent(0.0) * pow(gas, 3.0) * 0.22;
  color += accent(0.86) * rim * 0.85;
  color += mix(accent(0.45), vec3(1.0), 0.6) * core * (0.25 + 0.5 * gas);

  /* Scattered stars give the sky scale without lifting its floor. */
  float starSeed = hash12(floor(p * 220.0));
  float star = step(0.9975, starSeed) * pow(abs(sin(p.x * 130.0 + p.y * 91.0)), 12.0);
  color += vec3(star) * (1.0 - gas) * 0.9;

  color *= 0.4 + 0.85 * smoothstep(1.7, 0.25, length(p));
  return color;
}

vec3 glass(vec2 p, float t) {
  /* Rippled glass: dark tinted sheet crossed by thin caustic highlights. */
  vec2 q = p * (0.95 + uScale * 0.45);
  vec2 warp = vec2(
    fbm(q * 0.5 + vec2(0.0, t * 0.7)),
    fbm(q * 0.5 + vec2(4.1, -t * 0.6))
  ) - 0.5;
  vec2 r = q + warp * (0.75 + uDistortion * 2.4);

  /* Summed radial waves; normalised so the caustic bands stay tight. */
  float wave = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 center = vec2(sin(fi * 2.1 + t * TAU * 0.3), cos(fi * 1.7 - t * TAU * 0.24)) * 1.5;
    float frequency = 7.5 + uWarp * 9.0 + fi * 2.6;
    wave += sin(length(r - center) * frequency - t * TAU * 2.0) / (fi + 1.0);
  }
  wave = wave / 1.8333 * 0.5 + 0.5;

  float body = fbm(r * 0.7 + 2.5);
  float detail = fbm(r * 1.8 - 1.3);
  float w = clamp(wave, 0.0, 1.0);
  /* Caustics are the crests where the wave surface focuses light. */
  float caustic = pow(w, 10.0);
  float ridge = pow(w, 26.0);

  /* Deep tinted sheet: only the wave crests and the refracted tint surface. */
  /* Display gamma lifts mid-tones hard, so the sheet sits near the floor
     and only the caustic crests carry real luminance. */
  vec3 tint = accent(clamp(body * 1.15 + 0.05, 0.0, 1.0));
  vec3 color = mix(uBase * 1.1, tint * 0.09, 0.45) * (0.35 + 0.65 * detail);
  color += accent(clamp(detail + 0.7, 0.0, 1.0)) * caustic * 0.85;
  color += mix(vec3(1.0), tint, 0.8) * ridge * 1.5;
  return color;
}

vec3 tunnel(vec2 p, float t) {
  float radius = length(p);
  float angle = angleOf(p);
  float depth = 1.0 / (radius * (1.5 - uWarp * 0.6) + 0.28) + t * 5.0;
  float spokes = abs(sin(angle * (10.0 + uRays * 28.0) + depth * 0.7));
  spokes = pow(1.0 - spokes, 2.5 + (1.0 - uSoftness) * 5.0);
  float rings = abs(sin(depth * 2.2));
  rings = pow(1.0 - rings, 8.0 + (1.0 - uSoftness) * 12.0);
  float core = exp(-radius * 4.5);
  vec3 color = accent(fract(radius * 2.2 - t)) * (spokes * 0.35 + rings * 1.15);
  color += accent(0.98) * core * 2.2;
  color += uBase * 0.12;
  return color;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0) * 2.0;
  p *= (1.0 / max(uScale, 0.04));
  p += vec2(cos(uRandom) - 0.5, sin(uRandom) - 0.5) * 0.1;
  float t = uPhase;

  vec3 color;
  if (uPreset == 1) color = aurora(p, t);
  else if (uPreset == 2) color = liquid(p, t);
  else if (uPreset == 3) color = nebula(p, t);
  else if (uPreset == 4) color = glass(p, t);
  else if (uPreset == 5) color = tunnel(p, t);
  else color = plasma(p, t);

  float vig = 1.0 - smoothstep(0.35, 1.25, length(uv - 0.5) * 1.6);
  color *= mix(0.55, 1.0, vig);
  color = max(color, vec3(0.0));
  outColor = vec4(color, 1.0);
}`;

export const BRIGHT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform float uThreshold;
void main() {
  vec3 color = texture(uSource, vUv).rgb;
  float luminance = max(max(color.r, color.g), color.b);
  float weight = smoothstep(uThreshold, 1.0, luminance);
  outColor = vec4(color * weight, 1.0);
}`;

export const BLUR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform vec2 uDirection;
uniform vec2 uTexel;
void main() {
  vec3 sum = texture(uSource, vUv).rgb * 0.227027;
  sum += texture(uSource, vUv + uDirection * uTexel * 1.384615).rgb * 0.316216;
  sum += texture(uSource, vUv - uDirection * uTexel * 1.384615).rgb * 0.316216;
  sum += texture(uSource, vUv + uDirection * uTexel * 3.230769).rgb * 0.070270;
  sum += texture(uSource, vUv - uDirection * uTexel * 3.230769).rgb * 0.070270;
  outColor = vec4(sum, 1.0);
}`;

export const COMPOSITE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform float uBloomStrength;
uniform float uGrain;
uniform float uGrainEnabled;
uniform float uVignette;
uniform float uVignetteEnabled;
uniform float uRings;
uniform float uRingsEnabled;
uniform float uWarp;
uniform float uSoftness;
uniform float uPhase;

${NOISE_FUNCTIONS}

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 center = vUv - 0.5;
  float radius = length(center);
  float aberration = 0.0016 + uWarp * 0.006;
  vec3 color = vec3(
    texture(uScene, vUv + center * aberration).r,
    texture(uScene, vUv).g,
    texture(uScene, vUv - center * aberration).b
  );
  color += texture(uBloom, vUv).rgb * uBloomStrength;

  if (uRingsEnabled > 0.5) {
    float bands = sin(radius * (150.0 + uRings * 320.0) - uPhase * 6.2831853 * 2.0);
    float line = smoothstep(0.86, 1.0, bands) * smoothstep(0.85, 0.1, radius);
    color += line * uRings * 0.42;
  }

  color = aces(color * 1.05);

  if (uGrainEnabled > 0.5) {
    float noise = hash12(vUv * uResolution + fract(uPhase * 97.0) * 271.0) - 0.5;
    color += noise * uGrain * 0.22;
  }

  if (uVignetteEnabled > 0.5) {
    float falloff = smoothstep(0.32, 0.92, radius * (1.02 + uSoftness * 0.2));
    color *= 1.0 - falloff * uVignette;
  }

  outColor = vec4(clamp(pow(color, vec3(1.0 / 2.2)), 0.0, 1.0), 1.0);
}`;
