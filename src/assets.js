// Loads every file the game needs before the first frame. Sources are listed in CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { renderer, scene, tiling } from './view.js';

// The build gives every file a name with a fingerprint, like rock-color-Dk3fQz.webp.
const addresses = import.meta.glob('./assets/*', { eager: true, query: '?url', import: 'default' });
const sizes = ASSET_SIZES, all = Object.values(sizes).reduce((n, size) => n + size, 0);      // from vite.config.js
let got = 0;
// Downloads one file, moves the loading screen along with every piece, and hands it on from memory.
async function load(name, loader) {
  const answer = await fetch(addresses['./assets/' + name]);
  if (!answer.ok) throw new Error(`Could not load ${name}: ${answer.status}`);
  const pieces = [], reader = answer.body.getReader();
  for (let next; !(next = await reader.read()).done;) { pieces.push(next.value); got += next.value.length; window.showLoading(0.04 + 0.80 * got / all); }
  const address = URL.createObjectURL(new Blob(pieces));
  try { return await loader.loadAsync(address); } finally { URL.revokeObjectURL(address); }
}
const picture = (name, color) => load(name, new THREE.TextureLoader()).then(t => tiling(t, color));
const model = name => load(name, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));

const names = ['sand', 'rock', 'snow'];
const [sky, light, props, rider, metal, ...ground] = await Promise.all([
  picture('sky.jpg', false), load('sky-light.hdr', new HDRLoader()), model('props.glb'), model('rider.glb'), picture('metal-color.webp', true),
  ...names.flatMap(n => [picture(n + '-color.webp', true), picture(n + '-normal.webp', false)]),
]);
window.showLoading(0.86, 'Building the run');
await new Promise(done => setTimeout(done, 30));  // lets the loading screen draw before the heavy work
sky.wrapT = THREE.ClampToEdgeWrapping; sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter;

// The real sunset sky lights the whole scene. It is turned so its sun stands where the game's sun is.
{
  const w = light.image.width, h = light.image.height, data = light.image.data, turn = Math.round(w * SUN_SHIFT());
  const copy = new data.constructor(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = (y * w + (x + turn + w) % w) * 4, to = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) copy[to + c] = data[from + c];
  }
  data.set(copy);
  light.mapping = THREE.EquirectangularReflectionMapping; light.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(light).texture;
  light.dispose(); pmrem.dispose();
}
// In the picture the sun is at 0.604 of the width. Three.js puts -z at 0.25 of the width, and right of it further on.
function SUN_SHIFT() { return 0.604 - (0.25 + 23 / 360); }

const meshes = {};
props.scene.traverse(o => { if (o.isMesh) meshes[o.name] = o; });
export const files = { sky, meshes, rider: rider.scene, ground: Object.fromEntries([['metal', metal], ...names.flatMap((n, i) => [[n, ground[i * 2]], [n + 'N', ground[i * 2 + 1]]])]) };
