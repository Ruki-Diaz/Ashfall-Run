// Embers, snow and ice dust around the camera.
import * as THREE from 'three';
import { PHONE, rnd } from './core.js';
import { glowMaterial, scene } from './view.js';
import { graphics, onGraphics } from './graphics.js';

// One cloud of points that wraps around the camera. Color and movement blend between zones.
const DUST_BOX = new THREE.Vector3(46, 26, 64);
export const dust = new THREE.Points(new THREE.BufferGeometry(), glowMaterial(`
  attribute vec4 aRand; uniform vec3 uShift, uBox; uniform float uSize, uPixels; varying float vA;
  void main() {
    vec3 at = aRand.xyz * uBox + uShift * (.7 + .6 * aRand.w) + vec3(sin(uTime * .9 + aRand.w * 40.), 0., cos(uTime * .7 + aRand.x * 40.)) * .5;
    vec3 middle = cameraPosition + vec3(0., -9., -26.);
    vec3 w = middle + mod(at - middle, uBox) - uBox * .5;
    vec4 eye = viewMatrix * vec4(w, 1.);
    float dist = length(eye.xyz);
    vA = smoothstep(2.5, 7., dist) * (1. - smoothstep(24., 44., dist)) * (.55 + .45 * sin(uTime * (2. + 3. * aRand.y) + aRand.x * 50.));
    gl_Position = projectionMatrix * eye;
    gl_PointSize = max(1.5, uSize * (.6 + aRand.w) * uPixels * projectionMatrix[1][1] / dist);
  }`, `
  uniform vec3 uColor; uniform float uOpacity; varying float vA;
  void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uColor, smoothstep(1., .1, r) * vA * uOpacity); }`, {
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uShift: { value: new THREE.Vector3() }, uBox: { value: DUST_BOX }, uSize: { value: 0.1 }, uPixels: { value: 400 }, uColor: { value: new THREE.Color() }, uOpacity: { value: 1 } } }));
{
  const count = 1500, rand = Float32Array.from({ length: count * 4 }, () => rnd());
  dust.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  dust.geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  onGraphics(() => dust.geometry.setDrawRange(0, (PHONE ? 700 : count) * (graphics.low ? 0.5 : 1)));
  dust.frustumCulled = false; dust.renderOrder = 7;
  scene.add(dust);
}

