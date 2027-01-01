// Renderer, lights, fog, shared shader code, bloom and the color grade.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { PHONE, CENTER, DEG, FADES, FOV_MIN, ZONES, baseY, blend, clamp, mix, rnd, zoneMix } from './core.js';

/* ---------- Renderer ---------- */
export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(FOV_MIN, 1, 0.2, 9000);

/* ---------- Look of each zone ---------- */
// Colors are measured from the reference video. sun and env are light strengths, sunTint the color of
// the low sun, haze the fog color, glow how much warm light the fog picks up toward the sun.
// The grade works on the finished picture: gain and lift tint the bright and the dark parts.
export const LOOK = [
  { haze: 0x716790, density: 0.0017, glow: 0.55, sun: 2.9, env: 0.42, sky: 0x8d84c8, ground: 0x7a4438, hemi: 0.60, seaDrop: 420,
    exposure: 1.00, gain: [1.03, 0.98, 1.02], lift: [0.004, 0.002, 0.012], saturation: 1.12, contrast: 1.07, vignette: 0.30,
    dust: 0xff6a20, dustGlow: 5.0, dustUp: 1.6, dustSize: 0.075, dustAlpha: 0.9 },
  { haze: 0x575068, density: 0.0120, glow: 0.10, sun: 0.55, env: 0.17, sky: 0x8a86b4, ground: 0x3c3448, hemi: 0.46, seaDrop: 330,
    exposure: 0.95, gain: [1.00, 0.96, 1.04], lift: [0.010, 0.006, 0.016], saturation: 0.92, contrast: 1.08, vignette: 0.42,
    dust: 0xffffff, dustGlow: 0.9, dustUp: -1.3, dustSize: 0.085, dustAlpha: 0.95 },
  { haze: 0x184a50, density: 0.0110, glow: 0.00, sun: 0.0, env: 0.10, sky: 0x6fb8c0, ground: 0x0e2c36, hemi: 0.60, seaDrop: 250,
    exposure: 1.00, gain: [1.00, 1.00, 0.98], lift: [0.002, 0.008, 0.012], saturation: 1.06, contrast: 1.10, vignette: 0.45,
    dust: 0xe8fffb, dustGlow: 1.0, dustUp: -0.7, dustSize: 0.055, dustAlpha: 1.0 },
  { haze: 0x5c5578, density: 0.0040, glow: 0.35, sun: 1.7, env: 0.34, sky: 0x8580c0, ground: 0x4a3a50, hemi: 0.55, seaDrop: 60,
    exposure: 0.98, gain: [1.00, 0.98, 1.05], lift: [0.008, 0.006, 0.018], saturation: 1.08, contrast: 1.08, vignette: 0.34,
    dust: 0xffffff, dustGlow: 0.5, dustUp: -1.0, dustSize: 0.06, dustAlpha: 0.0 },
  { haze: 0x625f88, density: 0.0012, glow: 0.35, sun: 2.3, env: 0.42, sky: 0x8a86c8, ground: 0x3e3a54, hemi: 0.62, seaDrop: 40,
    exposure: 1.00, gain: [1.00, 0.99, 1.05], lift: [0.006, 0.006, 0.018], saturation: 1.10, contrast: 1.10, vignette: 0.34,
    dust: 0xffd0a0, dustGlow: 0.6, dustUp: -0.5, dustSize: 0.05, dustAlpha: 0.25 },
];
const MIXED = ['density', 'glow', 'sun', 'env', 'hemi', 'seaDrop', 'exposure', 'saturation', 'contrast', 'vignette', 'dustGlow', 'dustUp', 'dustSize', 'dustAlpha'];
const COLORS = ['haze', 'sky', 'ground', 'dust'], TINTS = ['gain', 'lift'];
for (const l of LOOK) { for (const k of COLORS) l[k] = new THREE.Color(l[k]); for (const k of TINTS) l[k] = new THREE.Vector3(...l[k]); }
export const look = Object.fromEntries([...MIXED.map(k => [k, 0]), ...COLORS.map(k => [k, new THREE.Color()]), ...TINTS.map(k => [k, new THREE.Vector3()])]);
export function mixLook(d) {
  zoneMix(d);
  const a = LOOK[mix.ai], b = LOOK[mix.bi], t = mix.t;
  for (const k of MIXED) look[k] = a[k] + (b[k] - a[k]) * t;
  for (const k of COLORS) look[k].copy(a[k]).lerp(b[k], t);
  for (const k of TINTS) look[k].copy(a[k]).lerp(b[k], t);
  return look;
}

/* ---------- Noise picture ---------- */
// One tiling noise texture, computed at start. R, B and A are cloud noise; G is the distance to
// the nearest edge in a cell pattern, which becomes lava cracks, ice veins and puddles.
const aniso = Math.min(PHONE ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
export const noiseTexture = (() => {
  const S = 512, data = new Uint8Array(S * S * 4);
  const clouds = (channel, first, octaves) => {
    const sum = new Float32Array(S * S);
    for (let o = 0, f = first, amp = 1; o < octaves; o++, f *= 2, amp *= 0.55) {
      const grid = Float32Array.from({ length: f * f }, () => rnd() - 0.5), step = f / S;
      for (let y = 0, i = 0; y < S; y++) {
        const gy = y * step, y0 = Math.floor(gy), fy = gy - y0, v = fy * fy * (3 - 2 * fy), a = y0 * f, b = (y0 + 1) % f * f;
        for (let x = 0; x < S; x++, i++) {
          const gx = x * step, x0 = Math.floor(gx), fx = gx - x0, u = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % f;
          const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * u, low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * u;
          sum[i] += amp * (top + (low - top) * v);
        }
      }
    }
    for (let i = 0; i < S * S; i++) data[i * 4 + channel] = clamp((sum[i] * 0.95 + 0.5) * 255, 0, 255);
  };
  clouds(0, 4, 6); clouds(2, 5, 5); clouds(3, 32, 4);
  const C = 12, px = [], py = [];
  for (let i = 0; i < C * C; i++) { px.push(rnd(0.08, 0.92)); py.push(rnd(0.08, 0.92)); }
  for (let y = 0, i = 1; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    const gx = x * C / S, gy = y * C / S, cx = Math.floor(gx), cy = Math.floor(gy);
    let near = 9, next = 9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const k = (cy + oy + C) % C * C + (cx + ox + C) % C;
      const dist = Math.hypot(cx + ox + px[k] - gx, cy + oy + py[k] - gy);
      if (dist < near) { next = near; near = dist; } else if (dist < next) next = dist;
    }
    data[i] = clamp((next - near) * 255, 0, 255);
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
})();
export const softDot = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export const tiling = (t, color) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
};

/* ---------- Shared uniforms and shader code ---------- */
// Everything is computed in linear light and may be brighter than white; the last pass turns it into a picture.
export const SHAFT_COUNT = 13, VENT_COUNT = 7, STACK_COUNT = 12;
const many = (n, make) => Array.from({ length: n }, make);
export const shared = {
  uNoise: { value: noiseTexture }, uTime: { value: 0 },
  uUp: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3(0, 0, -1) },
  uHaze: { value: new THREE.Color() }, uBend: { value: 0 }, uDensity: { value: 0.005 }, uGlowFog: { value: 0.5 },
  uFades: { value: FADES.map(f => new THREE.Vector2(f[0], f[1])) },
  uShafts: { value: many(SHAFT_COUNT, () => new THREE.Vector4()) },
  uVents: { value: many(VENT_COUNT, () => new THREE.Vector4(0, 0, 0, 1)) },
};
const f4 = v => v.toFixed(4);
const outside = new THREE.Color().copy(LOOK[3].haze);
const SKY_GLSL = `
  uniform sampler2D uNoise; uniform float uTime, uDensity, uGlowFog; uniform vec3 uUp, uSun, uHaze;
  // Sunset colors for a direction: pink at the horizon, peach toward the sun, violet above.
  vec3 skyColor(vec3 dir) {
    float up = dot(dir, uUp);
    vec3 level = normalize(dir - uUp * up + 1e-5), sunLevel = normalize(uSun - uUp * dot(uSun, uUp));
    float warm = smoothstep(.62, 1., dot(level, sunLevel));
    vec3 low = mix(vec3(.36, .225, .345), vec3(.92, .50, .33), warm * warm), middle = mix(vec3(.205, .135, .300), vec3(.43, .245, .33), warm), high = vec3(.058, .054, .165);
    vec3 col = mix(low, middle, smoothstep(0., .15, up));
    return mix(col, high, smoothstep(.10, .58, up));
  }
  #ifndef BEND
  #define BEND
  uniform float uBend;
  #endif
  // On the open mountain the land curves away in the distance, so the bay shows behind it. Near the rider nothing moves.
  vec4 bend(vec4 w) { float far = max(length(w.xz - cameraPosition.xz) - 60., 0.); w.y -= uBend * far * far; return w; }
  // Distance haze. Toward the sun it lights up, like the mist over the bay.
  vec3 hazeColor(vec3 dir) { float s = max(dot(dir, uSun), 0.); return uHaze + vec3(1., .50, .26) * uGlowFog * (.05 * pow(s, 4.) + .20 * pow(s, 24.)); }
  float hazeAmount(float dist) { float f = uDensity * dist; return 1. - exp(-f * f); }
  vec3 withHaze(vec3 col, vec3 ray) { float dist = length(ray); return mix(col, hazeColor(ray / dist), hazeAmount(dist)); }
`;
export const GLSL = SKY_GLSL + `
  uniform vec2 uFades[4]; uniform vec4 uShafts[${SHAFT_COUNT}], uVents[${VENT_COUNT}];
`;
// A hand-written shader with the shared uniforms.
export const glowMaterial = (vertex, fragment, extra = {}) => new THREE.ShaderMaterial(Object.assign({}, extra, {
  uniforms: Object.assign({}, shared, extra.uniforms), vertexShader: GLSL + vertex, fragmentShader: GLSL + fragment,
}));

// Three.js measures fog by depth and with one flat color. This uses the true distance and the sky's light.
// Seen from inside the ice cave, everything past the exit gets the harbor's haze, not the cave's.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n  varying vec3 vRay; varying float vOutside;\n#endif';
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;
  vOutside = -cameraPosition.z < ${f4(FADES[2][1])} ? smoothstep(${f4(ZONES[2].end - 6)}, ${f4(ZONES[2].end + 26)}, -(cameraPosition + vRay).z) : 0.;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  varying vec3 vRay; varying float vOutside; uniform float fogDensity; uniform vec3 fogColor, uFogSun; uniform float uFogGlow;
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogDist = length(vRay), fogReach = mix(fogDensity, ${f4(LOOK[3].density)}, vOutside) * fogDist, fogSun = max(dot(vRay / fogDist, uFogSun), 0.);
  vec3 fogLight = mix(fogColor, vec3(${f4(outside.r)}, ${f4(outside.g)}, ${f4(outside.b)}), vOutside) + vec3(1., .50, .26) * uFogGlow * (.05 * pow(fogSun, 4.) + .20 * pow(fogSun, 24.));
  gl_FragColor.rgb = mix(max(gl_FragColor.rgb, 0.), fogLight, 1. - exp(-fogReach * fogReach));
#endif`;
// The same curve for every lit material.
THREE.ShaderChunk.common += '\n#ifndef BEND\n#define BEND\n  uniform float uBend;\n#endif\n';
THREE.ShaderChunk.project_vertex = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
float bendFar = max(length(mvPosition.xz - cameraPosition.xz) - 60., 0.);
mvPosition.y -= uBend * bendFar * bendFar;
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;
// Shadows fade out between 50 and 60 m from the camera, and past that the shadow map is not read at all.
{
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment, at = chunk.indexOf('SHADOWMAP_TYPE_PCF )\n\n\t\tfloat getShadow');
  const from = at < 0 ? chunk.indexOf('float getShadow( sampler2DShadow') : at, head = chunk.slice(0, from);
  const body = chunk.slice(from).replace('if ( frustumTest ) {', 'if ( frustumTest && SHADOW_AT < 60. ) {')
    .replace('return mix( 1.0, shadow, shadowIntensity );', 'return mix( 1., mix( shadow, 1., smoothstep( 50., 60., SHADOW_AT ) ), shadowIntensity );');
  THREE.ShaderChunk.shadowmap_pars_fragment = '#ifdef USE_FOG\n#define SHADOW_AT length( vRay )\n#else\n#define SHADOW_AT 0.\n#endif\n' + head + body;
}
scene.fog = new THREE.FogExp2(0xffffff, 0.005);
shared.uHaze.value = scene.fog.color;

// Lit materials go through here, so they get the haze light and any extra shader parts.
export function dress(material, edit) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { uFogSun: shared.uSun, uFogGlow: shared.uGlowFog });
    if (edit) edit(s);
  };
  if (edit) { const key = edit.toString() + (material.userData.key || ''); material.customProgramCacheKey = () => key; }
  return material;
}
export const standard = (options, edit) => dress(new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, options)), edit);

/* ---------- Lights ---------- */
export const SUN_SIDE = 23 / DEG, SUN_HEIGHT = 6.5 / DEG;
const LIGHT_SIDE = 34 / DEG, LIGHT_HEIGHT = 17 / DEG;
export const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
export const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.60, 0.36), 4);
sun.castShadow = true;
const SHADOW_BOX = { left: -52, right: 52, top: 31, bottom: -27, near: 1, far: 320 }, SHADOW_X = PHONE ? 1024 : 2048, SHADOW_Y = PHONE ? 640 : 1280;
sun.shadow.mapSize.set(SHADOW_X, SHADOW_Y);
Object.assign(sun.shadow.camera, SHADOW_BOX);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2;
export const fireLight = new THREE.PointLight(new THREE.Color(1, 0.30, 0.07), 0, 75, 1.6);      // the nearest lava fountain or bomb
scene.add(hemi, sun, sun.target, fireLight);

const X_AXIS = new THREE.Vector3(1, 0, 0), lightDir = new THREE.Vector3(), lightX = new THREE.Vector3(), lightY = new THREE.Vector3(), aimAt = new THREE.Vector3();
const towards = (out, side, height, tilt) => out.set(Math.sin(side) * Math.cos(height), Math.sin(height), -Math.cos(side) * Math.cos(height)).applyAxisAngle(X_AXIS, -tilt);
export function updateLight(d, tilt, now) {
  shared.uTime.value = now; shared.uBend.value = 0.0016 * clamp((395 - d) / 190, 0, 1);
  scene.fog.color.copy(look.haze);
  scene.fog.density = shared.uDensity.value = look.density;
  shared.uGlowFog.value = look.glow;
  hemi.color.copy(look.sky); hemi.groundColor.copy(look.ground); hemi.intensity = look.hemi;
  sun.intensity = look.sun;
  scene.environmentIntensity = look.env; scene.environmentRotation.set(-tilt, 0, 0);
  shared.uUp.value.set(0, Math.cos(tilt), -Math.sin(tilt));
  towards(shared.uSun.value, SUN_SIDE, SUN_HEIGHT, tilt);
  // Shadow area sits ahead of the rider and moves in whole shadow pixels, so edges do not shimmer.
  towards(lightDir, LIGHT_SIDE, LIGHT_HEIGHT, tilt);
  aimAt.set(CENTER, baseY(d + 24) + 3, -(d + 24));
  lightX.crossVectors(THREE.Object3D.DEFAULT_UP, lightDir).normalize(); lightY.crossVectors(lightDir, lightX);
  const sx = (SHADOW_BOX.right - SHADOW_BOX.left) / SHADOW_X, sy = (SHADOW_BOX.top - SHADOW_BOX.bottom) / SHADOW_Y, px = aimAt.dot(lightX), py = aimAt.dot(lightY);
  aimAt.addScaledVector(lightX, Math.round(px / sx) * sx - px).addScaledVector(lightY, Math.round(py / sy) * sy - py);
  sun.target.position.copy(aimAt);
  sun.position.copy(aimAt).addScaledVector(lightDir, 170);
}

/* ---------- Bloom and grade ---------- */
// The scene is drawn into a picture that can hold light brighter than white. UnrealBloomPass blurs its
// bright parts, and the grade adds that glow, maps the light to the screen (ACES) and colors the zone.
// The stock pass writes the glow back over the large picture, which costs 2 ms; adding it in the grade is free.
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
class Bloom extends UnrealBloomPass {
  get glow() { return this.renderTargetsHorizontal[0].texture; }
  render(renderer, source) {
    const quad = this._fsQuad, step = (material, to) => { quad.material = material; renderer.setRenderTarget(to); quad.render(renderer); };
    this.highPassUniforms.tDiffuse.value = source; this.highPassUniforms.luminosityThreshold.value = this.threshold;
    step(this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i], u = blur.uniforms;
      u.colorTexture.value = from.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; step(blur, this.renderTargetsHorizontal[i]);
      u.colorTexture.value = this.renderTargetsHorizontal[i].texture; u.direction.value = UnrealBloomPass.BlurDirectionY; step(blur, this.renderTargetsVertical[i]);
      from = this.renderTargetsVertical[i];
    }
    const all = this.compositeMaterial.uniforms;
    all.bloomStrength.value = this.strength; all.bloomRadius.value = this.radius; all.bloomTintColors.value = this.bloomTintColors;
    step(this.compositeMaterial, this.renderTargetsHorizontal[0]);
  }
}
const bloom = new Bloom(new THREE.Vector2(4, 4), 0.30, 0.62, 1.15);
const grade = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tDiffuse: { value: target.texture }, tGlow: { value: bloom.glow }, uExposure: { value: 1 }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uSaturation: { value: 1 }, uContrast: { value: 1 }, uVignette: { value: 0.3 }, uClock: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, tGlow; uniform vec3 uGain, uLift; uniform float uExposure, uSaturation, uContrast, uVignette, uClock; varying vec2 vUv;
    void main() {
      vec2 off = vUv - .5;
      vec3 col = (max(texture2D(tDiffuse, vUv).rgb, 0.) + texture2D(tGlow, vUv).rgb) * uExposure * (1. - uVignette * smoothstep(.12, .62, dot(off, off) * 1.5));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      col = gl_FragColor.rgb;
      col = col * uGain + uLift * (1. - col);
      col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uSaturation);
      col = max(.18 * pow(max(col, 0.) / .18, vec3(uContrast)), 0.);
      gl_FragColor = vec4(min(col, 1.), 1.);
      #include <colorspace_fragment>
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uClock, vec2(.06711056, .00583715))));
      gl_FragColor.rgb += (grain - .5) / 200.;                 // hides steps in the smooth sky
    }`,
});
const screenQuad = new FullScreenQuad(grade);
export const post = { target, bloom, grade };

const MOST_PIXELS = 3.2e6;                            // large sharp screens get a slightly softer 3D picture; the HUD and menus stay sharp
const SHARPEST = PHONE ? 1.5 : 2, GLOW_SIZE = PHONE ? 1 / 4 : 1 / 2;      // phones: fewer pixels, and the glow is blurred in a smaller picture
let sharpness = 1;
export function resize() {
  const ratio = Math.min(devicePixelRatio, SHARPEST, Math.max(1, Math.sqrt(MOST_PIXELS / (innerWidth * innerHeight)))) * sharpness;
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  const samples = devicePixelRatio >= 1.5 ? 2 : 4;   // sharp screens need less edge smoothing
  if (target.samples !== samples) { target.samples = samples; target.dispose(); }
  target.setSize(Math.floor(innerWidth * ratio), Math.floor(innerHeight * ratio));
  bloom.setSize(innerWidth * ratio * GLOW_SIZE, innerHeight * ratio * GLOW_SIZE);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// Keeps 60 fps on slower or warm machines: when more than 1 in 50 frames of a run came late, the next
// runs are drawn a little softer. On a computer it only changes between runs, so a run never stutters for
// it. Phones differ much more, so there it also looks every 3 seconds and helps when 1 in 10 came late.
const pace = { frames: 0, late: 0, capped: false };
export function watchPace(ms) {
  pace.frames++; if (ms > 21 && ms < 200) pace.late++;
  if (PHONE && pace.frames >= 180) settlePace(10);
}
export function settlePace(allowed = 50) {
  const late = pace.late / Math.max(pace.frames, 1), before = sharpness;
  if (pace.frames >= 180 && !pace.capped) {
    if (late > 0.9 && PHONE) {                   // every frame late: battery saving may hold the phone at 30 fps
      if (sharpness > 0.6) sharpness = 0.6; else { sharpness = 0.85; pace.capped = true; }      // softer did not help, so stop trying
    } else if (late > 1 / allowed && sharpness > 0.6) sharpness *= 0.85;
  }
  pace.frames = pace.late = 0;
  if (sharpness !== before) dispatchEvent(new Event('resize'));
}

export function render(now) {
  const u = grade.uniforms;
  u.uExposure.value = look.exposure; u.uGain.value.copy(look.gain); u.uLift.value.copy(look.lift);
  u.uSaturation.value = look.saturation; u.uContrast.value = look.contrast; u.uVignette.value = look.vignette; u.uClock.value = now * 60 % 97 | 0;
  renderer.info.reset();
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
  renderer.autoClear = false;                      // every step below covers its whole picture
  bloom.render(renderer, target.texture);
  renderer.setRenderTarget(null); screenQuad.render(renderer);
  renderer.autoClear = true;
}
export { blend };
