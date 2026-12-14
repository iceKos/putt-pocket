import * as T from 'three';

// A single batch shared by all courses. Keep most of the motion outside the fairway.
const seasons = [
  [0xff94b8, 0xffd9e5], [0xffeeaa, 0xfffaf2], [0xffad55, 0xffea85],
  [0xffffff, 0xcafaff], [0xff7171, 0xffeb78], [0xffde92, 0xfff2c3],
  [0xff543d, 0xffcc51], [0xff862b, 0xd94128], [0xb7ff86, 0xffe77d], [0x98ffed, 0xffffff],
];

export function makeAtmosphere(scene: T.Scene) {
  const count = 96;
  const flecks = new T.InstancedMesh(new T.CircleGeometry(1, 7),
    new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }), count);
  flecks.frustumCulled = false;
  flecks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(flecks);
  const pose = new T.Object3D();
  const color = new T.Color();
  const seeds = Array.from({ length: count }, (_, i) => ({
    x: ((i * 73) % count) / count * 19 - 9.5,
    z: ((i * 31) % count) / count * 16 - 7,
    phase: (i * 0.618034) % 1,
  }));
  let snow = false, rising = false, leaf = false;

  function setSeason(hole: number, layout: number) {
    snow = hole === 3 || hole === 9;
    rising = (hole === 1 && layout === 1) || hole === 6 || hole === 8;
    leaf = [0, 2, 4, 7].includes(hole);
    flecks.count = snow ? count : leaf ? 70 : 48;
    for (let i = 0; i < flecks.count; i++) {
      flecks.setColorAt(i, color.setHex(seasons[hole][i % 2]));
    }
    if (flecks.instanceColor) flecks.instanceColor.needsUpdate = true;
  }

  function update(time: number) {
    for (let i = 0; i < flecks.count; i++) {
      const { x, z, phase } = seeds[i];
      const cycle = (phase + time * (0.064 + (i % 7) * 0.009)) % 1;
      const sway = time * 1.4 + i;
      const y = (rising ? cycle : 1 - cycle) * 4.4;
      const size = (leaf ? 0.074 : snow ? 0.038 : 0.031) * Math.min(1, cycle * 7, (1 - cycle) * 7)
        * (Math.abs(x) < 4.7 && Math.abs(z) < 4 ? 0.52 : 1) * (0.7 + 0.55 * phase);
      pose.position.set(x + Math.sin(sway) * 0.38 + (cycle - 0.5) * 2, y, z + Math.cos(sway * 0.65) * 0.45);
      pose.rotation.set(leaf ? sway : -0.75, leaf ? sway * 0.7 : 0, sway);
      pose.scale.set(size, size * (leaf ? 0.57 : 1), 1);
      pose.updateMatrix();
      flecks.setMatrixAt(i, pose.matrix);
    }
    flecks.instanceMatrix.needsUpdate = true;
  }
  return { setSeason, update };
}

// The Kyoto garden sits on a sandy island. Layers stay below the koi pond.
export function gardenIsland(parent: T.Group) {
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main(){
        float swell = sin(p.y * .8 + time * .32) + sin(p.x * 1.3 - time * .4);
        float wave = sin(p.x * 3. + time + swell * 2.) + sin(p.y * 13. + time * 1.4 + swell);
        vec3 water = mix(vec3(.018,.32,.42), vec3(.065,.65,.69), .53 + .16 * swell + .055 * wave);
        gl_FragColor = vec4(water + .35 * smoothstep(1.94,2.,wave),1.);
        #include <colorspace_fragment>
      }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(60, 60), water);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.317;
  parent.add(sea);
  const outline = new T.Shape();
  for (let i = 0; i < 96; i++) {
    const a = i * Math.PI / 48;
    const edge = (v: number) => Math.sign(v) * Math.abs(v) ** 0.63;
    const r = 1 + 0.034 * Math.sin(9 * a) + 0.02 * Math.cos(15 * a);
    const x = 7.22 * edge(Math.cos(a)) * r;
    const y = 6.22 * edge(Math.sin(a)) * r;
    if (i) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  }
  const shore = new T.ShapeGeometry(outline).rotateX(-Math.PI / 2);
  for (const [scale, y, color] of [[1.065,-0.313,0x7be4cf],[1.038,-0.31,0xfff3ce],[1,-0.303,0xecc995],[0.965,-0.296,0x86bd77]]) {
    const layer = new T.Mesh(shore, new T.MeshStandardMaterial({ color }));
    layer.receiveShadow = true;
    layer.position.y = y;
    layer.scale.set(scale, 1, scale);
    parent.add(layer);
  }
  const path = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshStandardMaterial({ color: 0xf3d69e }));
  path.rotation.x = -Math.PI / 2;
  path.scale.set(4.15, 3.55, 1);
  path.position.set(-1.8, -0.282, 1.66);
  path.receiveShadow = true;
  parent.add(path);

  const shrubs = new T.InstancedMesh(new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({ flatShading: true }), 640);
  const stamp = new T.Object3D();
  const tint = new T.Color();
  let id = 0;
  for (let i = 0; i < 112; i++) {
    const a = i * Math.PI / 56;
    const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.63 * 6.23;
    const z = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.63 * 5.4;
    if (z > 4.8 && x > -4 && x < 4.6) continue;
    const r = 0.29 + 0.18 * Math.sin(i * 4.71 + 0.6);
    stamp.position.set(x, -0.215, z);
    stamp.scale.set(r * 1.25, r, r);
    stamp.rotation.y = a;
    stamp.updateMatrix();
    shrubs.setMatrixAt(id, stamp.matrix);
    shrubs.setColorAt(id++, tint.setHex([0x247668,0x429757,0x86ba47,0x318961][i % 4]));
    for (let j = 0; j < 4; j++) {
      stamp.position.set(x + r * 0.65 * Math.cos(i+j), -0.21 + r * 0.78, z + r * 0.56 * Math.sin(i+j));
      stamp.scale.setScalar(0.042 + r * 0.05);
      stamp.updateMatrix();
      shrubs.setMatrixAt(id, stamp.matrix);
      shrubs.setColorAt(id++, tint.setHex([0xff8596,0xffdf72,0xfff1d2][i % 3]));
    }
  }
  shrubs.count = id;
  shrubs.castShadow = shrubs.receiveShadow = true;
  parent.add(shrubs);
  return (time: number) => { water.uniforms.time.value = time; };
}
