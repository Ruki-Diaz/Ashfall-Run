// Loads every file the game needs before the first frame. Sources are listed in CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { renderer, scene, tiling } from './view.js';

const url = name => import.meta.env.BASE_URL + 'assets/' + name;
const picture = (name, color) => new THREE.TextureLoader().loadAsync(url(name)).then(t => tiling(t, color));
const model = name => new GLTFLoader().loadAsync(url(name));

const names = ['sand', 'rock', 'snow', 'metal'];
const [sky, light, props, rider, ...ground] = await Promise.all([
  picture('sky.jpg', false), new HDRLoader().loadAsync(url('sky-light.hdr')), model('props.glb'), model('rider.glb'),
  ...names.flatMap(n => [picture(n + '-color.webp', true), picture(n + '-normal.webp', false)]),
]);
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
export const files = { sky, meshes, rider: rider.scene, ground: Object.fromEntries(names.flatMap((n, i) => [[n, ground[i * 2]], [n + 'N', ground[i * 2 + 1]]])) };
