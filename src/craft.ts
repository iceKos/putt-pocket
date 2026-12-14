import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Keep unit dimensions for animated pieces. Share bevels by approximate aspect
// ratio so a long beam has the same corner radius as its short end.
const cubes = new Map<string, T.BufferGeometry>();
const plain = new T.BoxGeometry();
export function bevel(w: number, h: number, d: number) {
  const min = Math.min(w, h, d);
  if (min < 0.04 || Math.max(w, h, d) > 16) return plain;
  const bucket = (n: number) => 2 ** Math.round(Math.log2(n / min));
  const x = bucket(w), y = bucket(h), z = bucket(d);
  const key = [x, y, z].join('/');
  let shape = cubes.get(key);
  if (!shape) {
    shape = new RoundedBoxGeometry(x, y, z, 1, 0.19).scale(1/x, 1/y, 1/z);
    cubes.set(key, shape);
  }
  return shape;
}

type Finish = 'stone' | 'wood' | 'glaze' | 'gold';
const paints = new Map<string, T.MeshStandardMaterial>();
function surfacePattern(wood: boolean) {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size, y = Math.floor(i / size) / size;
    const noise = (Math.sin(i * 78.233) * 43758.54) % 1;
    const wave = y * 56 + Math.sin(x * 7 + y * 5) + Math.sin(x * 2 + y * 23);
    const tone = wood ? 230 + 13 * Math.sin(wave) + 8 * Math.sin(2.2 * wave) + noise * 3
      : 238 + noise * 15;
    data.set([tone, tone, tone, 255], i * 4);
  }
  const map = new T.DataTexture(data, size, size);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
const timber = surfacePattern(true);
const grit = surfacePattern(false);
export function paint(hex: number, finish: Finish = 'stone') {
  const key = finish + hex;
  let material = paints.get(key);
  if (material) return material;
  const color = new T.Color(hex).offsetHSL(0, 0.055, 0.018);
  material = new T.MeshStandardMaterial({
    color, roughness: { stone: 0.8, wood: 0.58, glaze: 0.28, gold: 0.31 }[finish],
    metalness: finish === 'gold' ? 0.19 : 0,
    map: finish === 'stone' ? grit : finish === 'wood' ? timber : null,
  });
  // Cool reflected light at the base and warm highlights on upward planes.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 tint;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float level = clamp(position.y + .5, 0., 1.);
      tint = mix(vec3(.69,.72,.84), vec3(1.12,1.07,1.02), level);
      tint += max(normal.y, 0.) * .08;
    `);
    shader.fragmentShader = 'varying vec3 tint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb *= tint;
    `);
  };
  paints.set(key, material);
  return material;
}

// Batch small repeated decorations in local coordinates, including pieces
// attached to animated parent groups.
export function stamps(parent: T.Object3D, shape: T.BufferGeometry, capacity: number, shadows = false, finish: Finish = 'glaze') {
  const batch = new T.InstancedMesh(shape, paint(0xffffff, finish), capacity);
  batch.castShadow = shadows;
  batch.receiveShadow = true;
  batch.count = 0;
  parent.add(batch);
  const pose = new T.Object3D();
  const tint = new T.Color();
  return (color: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, tilt = 0) => {
    pose.position.set(x, y, z);
    pose.rotation.set(0, yaw, tilt, 'YXZ');
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    batch.setMatrixAt(batch.count, pose.matrix);
    batch.setColorAt(batch.count++, tint.setHex(color));
  };
}

const softDisk = new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
const shade = new T.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 p;
    void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 p;
    void main(){ gl_FragColor=vec4(.025,.065,.09,.48*(1.-smoothstep(.08,1.,length(p)))); }`,
});
export function contact(parent: T.Object3D, x: number, y: number, z: number, rx: number, rz = rx) {
  const shadow = new T.Mesh(softDisk, shade);
  shadow.scale.set(rx, 1, rz);
  shadow.position.set(x, y, z);
  parent.add(shadow);
  return shadow;
}

export const accents = [0xc94243, 0x0e9188, 0xac4637, 0x467caa, 0x147b99,
  0x137b84, 0xcc3228, 0x196d6a, 0x14866e, 0x3d779a];

// Layered flower clusters for treetops, hedges and planters.
const bud = new T.IcosahedronGeometry(1, 0);
export function blossoms(parent: T.Object3D, colors: number[], count: number, radius: number, height: number, spread: number) {
  const place = stamps(parent, bud, count * 4);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const r = Math.sqrt((i + 0.5) / count);
    const x = Math.cos(angle) * r * radius;
    const z = Math.sin(angle) * r * radius * 0.71;
    const y = height + (1 - r * r) * spread + Math.sin(13 * i) * 0.052;
    const size = radius * (0.056 + 0.021 * Math.cos(i * 4));
    for (let j = 0; j < 4; j++) {
      const a = angle + j * Math.PI / 2;
      place(colors[(i + (j === 0 ? 1 : 0)) % colors.length], x + Math.cos(a) * size * 0.79, y,
        z + Math.sin(a) * size * 0.79, size, size * 0.78, size, a);
    }
  }
}

// A ribbed canopy with pairs of tapered leaflets instead of solid ellipsoids.
export function palmCrown(parent: T.Object3D, height: number, size: number) {
  const crown = new T.Group();
  crown.position.set(0.08, height, 0);
  crown.scale.setScalar(size);
  parent.add(crown);
  const leaf = stamps(crown, new T.OctahedronGeometry(1), 8 * 15, true);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const rise = i % 2 ? 0.28 : 0.13;
    for (let j = 0; j < 5; j++) {
      const t = (j + 0.5) / 5;
      const y = Math.sin(t * 2.8) * rise - t * t * 0.14;
      const x = t * (i % 2 ? 0.88 : 1.04);
      const pitch = Math.cos(t * 2.8) * 2.8 * rise - t * 0.28;
      const green = [0x1a7854, 0x38a153, 0x7fba3f, 0x92c84a, 0x63ae42][j];
      for (const side of [-1, 0, 1]) {
        const width = side * (1 - t * 0.69) * 0.12;
        leaf(side ? green : 0x9bc74d, x * Math.cos(a) + width * Math.sin(a), y - Math.abs(width) * 0.33,
          -x * Math.sin(a) + width * Math.cos(a), 0.23, 0.055, side ? 0.105 : 0.064, a - side * 0.62, pitch);
      }
    }
  }
  const fruit = stamps(crown, bud, 3);
  for (let i = 0; i < 3; i++) fruit(0xc78c39, Math.cos(2*i)*0.14, -0.14, Math.sin(2*i)*0.14, 0.12, 0.15, 0.12);
}

export function medallion(parent: T.Object3D, x: number, y: number, z: number, radius: number, color: number) {
  const top = stamps(parent, new T.CylinderGeometry(1, 1, 1, 32), 3);
  top(0xffce65, x, y, z, radius, 0.04, radius);
  top(color, x, y + 0.022, z, radius * 0.86, 0.022, radius * 0.86);
  top(0xffe89a, x, y + 0.046, z, radius * 0.19, 0.038, radius * 0.19);
  const rays = stamps(parent, new T.OctahedronGeometry(1), 8);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    rays(i % 2 ? 0xffb83f : 0xfff4cd, x + Math.cos(a) * radius * 0.48, y + 0.036,
      z + Math.sin(a) * radius * 0.48, radius * 0.32, 0.03, radius * 0.148, -a);
  }
}

// A short falloff at the foot of each rail gives it depth on the unlit side.
// Combine all segments into one transparent draw per group.
const shadowPaint = new T.MeshBasicMaterial({
  color: 0x092e35, vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false,
});
export function edgeShadows(parent: T.Object3D, edges: readonly {
  from: { x: number; z: number }; to: { x: number; z: number };
}[]) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const { from, to } of edges) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const scale = 0.27 / Math.hypot(dx, dz);
    const start = vertices.length / 3;
    for (const { x, z } of [from, to]) {
      vertices.push(x, 0.006, z, x - dz * scale, 0.006, z + dx * scale);
      colors.push(1, 1, 1, 0.36, 1, 1, 1, 0);
    }
    indices.push(start, start + 1, start + 2, start + 1, start + 2, start + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  parent.add(new T.Mesh(geo, shadowPaint));
}
