/**
 * Every GLSL program of the renderer. See docs/RENDERING.md for the frame
 * graph these belong to.
 *
 * Conventions:
 *  - Pixel row 0 of an image is texture v = 0 in every offscreen pass; only
 *    passes that draw to the canvas flip (uFlipY = 1).
 *  - All instanced quads share VS_QUAD and its four generic vec4 attributes.
 */

export const VS_QUAD = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aDst;
layout(location=2) in vec4 aSrc;
layout(location=3) in vec4 aTint;
layout(location=4) in vec4 aFx;
uniform vec2 uTarget;
uniform vec2 uTexSize;
uniform float uFlipY;
out vec2 vUv;
out vec2 vLocal;
flat out vec4 vSrc;
flat out vec4 vTint;
flat out vec4 vFx;
void main() {
  vec2 p = aDst.xy + aPos * aDst.zw;
  vUv = mix(aSrc.xy, aSrc.zw, aPos) / uTexSize;
  vLocal = aPos;
  vSrc = aSrc;
  vTint = aTint;
  vFx = aFx;
  vec2 ndc = p / uTarget * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, ndc.y * (1.0 - 2.0 * uFlipY), 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vLocal;
flat in vec4 vSrc;
flat in vec4 vTint;
flat in vec4 vFx;
`;

/**
 * World geometry into the G-buffer. No blending: pixel art is opaque or absent.
 *   tint  rgb multiplier, a = alpha multiplier
 *   fx    x flash (0..1 toward white), y emissive multiplier,
 *         z lit (1 = receives light, 0 = self-colored like the sky),
 *         w aux mode: 0 = use the aux texture, 1 = flat and not an occluder,
 *                     2 = flat and an occluder
 */
export const FS_GBUFFER =
  HEAD +
  `uniform sampler2D uColor;
uniform sampler2D uAux;
layout(location=0) out vec4 oAlbedo;
layout(location=1) out vec4 oNormal;
layout(location=2) out vec4 oEmissive;
void main() {
  vec4 c = texture(uColor, vUv);
  if (c.a * vTint.a < 0.5) discard;
  vec3 rgb = c.rgb * vTint.rgb;
  vec4 x = texture(uAux, vUv);
  float mode = vFx.w;
  vec2 n = mode > 0.5 ? vec2(0.5) : x.rg;
  float emissive = mode > 0.5 ? vFx.y : x.b * vFx.y;
  float occluder = mode > 1.5 ? 1.0 : (mode > 0.5 ? 0.0 : x.a);
  oAlbedo = vec4(mix(rgb, vec3(1.0), vFx.x), 1.0);
  oNormal = vec4(n, 0.0, vFx.z);
  oEmissive = vec4(rgb * emissive + vec3(vFx.x) * 0.5, occluder);
}`;

/**
 * One point light, additive into the light buffer.
 *   src   x, y light position in target pixels, z radius, w height above the wall
 *   tint  rgb color, a intensity
 *   fx    x shadow steps (0 = no shadows), y normal strength, z how many
 *         pixels light soaks into solid rock
 */
export const FS_LIGHT =
  HEAD +
  `uniform sampler2D uNormal;
uniform sampler2D uEmissive;
uniform vec2 uTarget;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 d = vSrc.xy - p;
  float dist = length(d);
  float radius = vSrc.z;
  if (dist >= radius) discard;
  float att = 1.0 - dist / radius;
  att *= att;

  vec4 nx = texture(uNormal, p / uTarget);
  vec2 n2 = nx.rg * 2.0 - 1.0;
  vec3 N = vec3(n2, sqrt(max(0.05, 1.0 - dot(n2, n2))));
  vec3 L = normalize(vec3(d, vSrc.w));
  // response relative to a flat surface, so flat areas keep the plain falloff
  float diffuse = mix(1.0, clamp(dot(N, L) / max(L.z, 0.25), 0.0, 2.2), vFx.y);

  float visible = 1.0;
  int steps = int(vFx.x);
  if (steps > 0 && dist > 1.0) {
    vec2 dir = d / dist;
    float stepLen = dist / float(steps);
    float thickness = 0.0;
    for (int i = 0; i < 32; i++) {
      if (i >= steps) break;
      vec2 q = p + dir * ((float(i) + 0.5) * stepLen);
      thickness += texture(uEmissive, q / uTarget).a * stepLen;
    }
    visible = 1.0 - smoothstep(vFx.z * 0.35, vFx.z, thickness);
  }
  o = vec4(vTint.rgb * (vTint.a * att * diffuse * visible), 1.0);
}`;

/** 4-tap blur while halving the resolution. Optional bright-pass threshold. */
export const FS_DOWN =
  HEAD +
  `uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
out vec4 o;
void main() {
  vec3 s = texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  s *= 0.25;
  if (uThreshold > 0.0) {
    float peak = max(s.r, max(s.g, s.b));
    s *= max(peak - uThreshold, 0.0) / max(peak, 0.0001);
  }
  o = vec4(s, 1.0);
}`;

/** Tent upsample, drawn additively into the next larger bloom level. */
export const FS_UP =
  HEAD +
  `uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uGain;
out vec4 o;
void main() {
  vec3 s = texture(uTex, vUv + uTexel * vec2(-0.5, -0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2( 0.5, -0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2(-0.5,  0.5)).rgb
         + texture(uTex, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
  o = vec4(s * 0.25 * uGain, 1.0);
}`;

/** Albedo x light + emissive, into the HDR scene. */
export const FS_RESOLVE =
  HEAD +
  `uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform sampler2D uEmissive;
uniform sampler2D uLight;
uniform sampler2D uBounceA;
uniform sampler2D uBounceB;
uniform sampler2D uGrid;
uniform vec2 uOrigin;      // world pixel of this target's (0,0)
uniform vec2 uGridOrigin;  // world pixel of the grid's (0,0) corner
uniform vec2 uGridSize;    // grid size in world pixels
uniform vec3 uDay;
uniform vec3 uCave;
uniform vec3 uAmbient;
uniform float uBands;      // 0 = smooth light
uniform float uEmissiveGain;
uniform float uBounceGain;
out vec4 o;

float bayer4(vec2 p) {
  ivec2 i = ivec2(mod(p, 4.0));
  int idx = i.y * 4 + i.x;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[idx]) + 0.5) / 16.0;
}

void main() {
  vec3 albedo = texture(uAlbedo, vUv).rgb;
  vec4 nx = texture(uNormal, vUv);
  vec3 emissive = texture(uEmissive, vUv).rgb;
  vec2 world = gl_FragCoord.xy + uOrigin;

  vec2 grid = texture(uGrid, (world - uGridOrigin) / uGridSize).rg;
  vec2 n2 = nx.rg * 2.0 - 1.0;
  // daylight comes from above and a little from the left; work light is softer
  float hemi = 1.0 - n2.y * 0.42 - n2.x * 0.14;
  vec3 light = uDay * (grid.r * hemi) + uCave * (grid.g * mix(1.0, hemi, 0.6)) + uAmbient;
  light += texture(uLight, vUv).rgb;
  light += (texture(uBounceA, vUv).rgb + texture(uBounceB, vUv).rgb) * uBounceGain;

  if (uBands > 0.0) {
    float peak = max(light.r, max(light.g, light.b));
    // flat bands with a narrow dithered seam between them
    float q = floor(min(peak, 1.6) * uBands + 0.5 + (bayer4(world) - 0.5) * 0.45) / uBands;
    light *= q / max(peak, 0.0001);
  }

  vec3 lit = albedo * mix(vec3(1.0), light, nx.a);
  o = vec4(lit + emissive * uEmissiveGain, 1.0);
}`;

/** Textured quad with tint. Output is premultiplied alpha. Used by UI and unlit effects. */
export const FS_SPRITE =
  HEAD +
  `uniform sampler2D uColor;
out vec4 o;
void main() {
  vec4 c = texture(uColor, vUv) * vTint;
  o = vec4(c.rgb * c.a * (1.0 + vFx.y), c.a);
}`;

/** A soft round blob with no texture: glows and flashes. tint = color and strength. */
export const FS_BLOB =
  HEAD +
  `out vec4 o;
void main() {
  float d = length(vLocal - 0.5) * 2.0;
  float k = clamp(1.0 - d, 0.0, 1.0);
  o = vec4(vTint.rgb * (k * k * vTint.a), 0.0);
}`;

/**
 * An expanding shock ring written into the distortion buffer.
 *   src  x, y center in target pixels, z radius, w ring width
 *   tint x strength in pixels
 */
export const FS_RING =
  HEAD +
  `out vec4 o;
void main() {
  vec2 d = gl_FragCoord.xy - vSrc.xy;
  float dist = length(d);
  float k = 1.0 - abs(dist - vSrc.z) / vSrc.w;
  if (k <= 0.0 || dist < 0.5) discard;
  k = k * k * (3.0 - 2.0 * k);
  o = vec4(d / dist * (k * vTint.x), 0.0, 1.0);
}`;

/**
 * Heat haze written into the distortion buffer: the picture inside a
 * rectangle wavers sideways, most at its bottom (over the heat), fading
 * toward its top and its sides. The post pass rounds it to whole pixels.
 *   src  x, y top-left in target pixels, z width, w height
 *   tint x strength in pixels
 */
export const FS_HAZE =
  HEAD +
  `uniform float uTime;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy - vSrc.xy;
  float k = clamp(p.y / vSrc.w, 0.0, 1.0);
  float side = clamp(min(p.x, vSrc.z - p.x) / 6.0, 0.0, 1.0);
  float wave = sin(gl_FragCoord.y * 0.7 - uTime * 5.0 + sin(gl_FragCoord.x * 0.13 + uTime * 0.8) * 1.7);
  o = vec4(wave * vTint.x * k * k * side, 0.0, 0.0, 1.0);
}`;

/** Distortion, bloom, tone curve, grade, vignette and flash: the finished art-resolution image. */
export const FS_POST =
  HEAD +
  `uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uDistort;
uniform vec2 uSize;
uniform float uBloomGain;
uniform float uUseDistort;
uniform float uChroma;
uniform float uVignette;
uniform float uFlash;
uniform vec3 uGrade;
out vec4 o;

vec3 shoulder(vec3 x) {
  // identity up to 0.88, then a short roll-off toward 1: art colors, white
  // included, come through unchanged; only overbright light is compressed
  vec3 t = max(x - 0.88, 0.0);
  return min(x, 0.88) + 0.12 * (1.0 - exp(-t * 8.0));
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 shift = vec2(0.0);
  if (uUseDistort > 0.5) shift = floor(texture(uDistort, vUv).rg + 0.5); // whole art pixels only
  vec2 uv = (px + shift) / uSize;
  vec3 c;
  if (uChroma > 0.0) {
    vec2 off = vec2(uChroma, 0.0) / uSize;
    c = vec3(texture(uScene, uv + off).r, texture(uScene, uv).g, texture(uScene, uv - off).b);
  } else {
    c = texture(uScene, uv).rgb;
  }
  c += texture(uBloom, uv).rgb * uBloomGain;
  c = shoulder(c) * uGrade;
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q) * uVignette;
  c = mix(c, vec3(1.0), uFlash);
  o = vec4(c, 1.0);
}`;

/** Final copy to the canvas. Optionally adds bloom at screen resolution ("soft glow"). */
export const FS_PRESENT =
  HEAD +
  `uniform sampler2D uColor;
uniform sampler2D uBloom;
uniform float uBloomGain;
out vec4 o;
void main() {
  vec4 c = texture(uColor, vUv);
  if (uBloomGain > 0.0) c.rgb += texture(uBloom, vUv).rgb * uBloomGain;
  o = c;
}`;

/**
 * Stateless particles: position is a function of spawn data and time, so the
 * CPU only writes a particle once, when it is born.
 *   dst   x, y spawn position (world px), z, w velocity (px/s)
 *   src   x birth time, y lifetime, z gravity (px/s^2), w size (px)
 *   tint  rgb color, a brightness
 *   fx    x drag (1/s), y flicker, z end size factor
 */
export const VS_PARTICLE = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aDst;
layout(location=2) in vec4 aSrc;
layout(location=3) in vec4 aTint;
layout(location=4) in vec4 aFx;
uniform vec2 uTarget;
uniform vec2 uOrigin;
uniform float uTime;
out vec4 vColor;
void main() {
  float age = uTime - aSrc.x;
  float life = aSrc.y;
  float t = age / life;
  if (age < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    vColor = vec4(0.0);
    return;
  }
  // velocity decays with drag: integrate v * exp(-k t)
  float k = max(aFx.x, 0.0001);
  float travel = (1.0 - exp(-k * age)) / k;
  vec2 pos = aDst.xy + aDst.zw * travel + vec2(0.0, 0.5 * aSrc.z * age * age);
  float size = max(1.0, floor(aSrc.w * mix(1.0, aFx.z, t) + 0.5));
  vec2 p = floor(pos - uOrigin) + aPos * size;
  float flicker = 1.0 - aFx.y * (0.5 + 0.5 * sin(age * 47.0 + aDst.x));
  float fade = 1.0 - t * t;
  vColor = vec4(aTint.rgb * (aTint.a * fade * flicker), 1.0);
  vec2 ndc = p / uTarget * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

export const FS_PARTICLE = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 o;
void main() { o = vColor; }`;

/**
 * Dust and smoke: one step of a small fluid field (velocity in rg, density
 * in b). Self-advection with turbulence, drag and slow settling; rock blocks it.
 */
export const FS_DUST_STEP =
  HEAD +
  `uniform sampler2D uState;
uniform sampler2D uOccluder;   // G-buffer emissive, a = solid
uniform vec2 uTexel;
uniform vec2 uScroll;          // how far the camera moved since the last step, in field texels
uniform float uTime;
uniform float uDt;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = vUv + uScroll * uTexel;
  vec4 here = texture(uState, uv);
  // semi-Lagrangian advection: look back along the velocity
  vec4 s = texture(uState, uv - here.rg * uTexel * uDt);
  vec2 vel = s.rg;
  float den = s.b;
  // turbulence: a slowly changing swirl field
  vec2 p = gl_FragCoord.xy * 0.06;
  float a = noise(p + vec2(0.0, uTime * 0.25)) * 6.2832 * 2.0;
  vel += vec2(cos(a), sin(a)) * (10.0 * uDt) * min(den * 4.0, 1.0);
  vel.y += 4.0 * uDt;                 // dust settles
  vel *= exp(-1.6 * uDt);             // air drag
  den *= exp(-0.42 * uDt);            // dust fades
  float solid = texture(uOccluder, vUv).a;
  if (solid > 0.5) { vel = vec2(0.0); den *= 0.75; }
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { vel = vec2(0.0); den = 0.0; }
  o = vec4(vel, den, 1.0);
}`;

/** Injects dust: a soft blob adding velocity (tint.xy) and density (tint.z). */
export const FS_DUST_SPLAT =
  HEAD +
  `out vec4 o;
void main() {
  vec2 d = vLocal - 0.5;
  float k = clamp(1.0 - length(d) * 2.0, 0.0, 1.0);
  k *= k;
  // outward push plus the requested drift
  vec2 push = normalize(d + vec2(0.0001)) * vTint.a + vTint.xy;
  o = vec4(push * k, vTint.z * k, 0.0);
}`;

/** Draws the dust field into the scene, lit by the light buffer. */
export const FS_DUST_DRAW =
  HEAD +
  `uniform sampler2D uState;
uniform sampler2D uLight;
uniform sampler2D uGrid;
uniform vec2 uOrigin;
uniform vec2 uGridOrigin;
uniform vec2 uGridSize;
uniform vec3 uDay;
uniform vec3 uCave;
uniform vec3 uColor;
uniform float uSteps;
out vec4 o;
void main() {
  float den = texture(uState, vUv).b;
  den = min(den, 1.4);
  if (uSteps > 0.0) den = floor(den * uSteps + 0.5) / uSteps;   // stepped, like hand-pixelled smoke
  if (den <= 0.0) discard;
  vec2 world = gl_FragCoord.xy + uOrigin;
  vec2 grid = texture(uGrid, (world - uGridOrigin) / uGridSize).rg;
  vec3 light = uDay * grid.r + uCave * grid.g + texture(uLight, vUv).rgb + vec3(0.06);
  float a = clamp(den * 0.55, 0.0, 0.8);
  o = vec4(uColor * light * a, a);
}`;
