import * as T from 'three';
import type { Point } from './golf';

export type Burst = 'putt' | 'bounce' | 'splash' | 'cup';
const COUNT = 256;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function golfBallMaterials(stripes: readonly string[]) {
  const size = 512;
  const height = size / 2;
  function surface(draw: (context: CanvasRenderingContext2D) => void, color = false) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    draw(context);
    const texture = new T.CanvasTexture(canvas);
    if (color) texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }

  // Staggered small depressions across a printable stripe and an ivory shell.
  const dimples: { x: number; y: number; radius: number }[] = [];
  for (let row = 1; row < 19; row++) {
    const count = Math.round(36 * Math.sin(row * Math.PI / 19));
    for (let column = 0; column < count; column++) {
      dimples.push({ x: (column + (row % 2) / 2) * size / count, y: row * height / 19, radius: Math.min(6, size / count * 0.43) });
    }
  }
  const stampDimples = (context: CanvasRenderingContext2D, tint: string, edge: string) => {
    for (const { x, y, radius } of dimples) {
      for (const wrap of [-size, 0, size]) {
        const spot = context.createRadialGradient(x + wrap, y, 0, x + wrap, y, radius);
        spot.addColorStop(0, tint);
        spot.addColorStop(0.62, tint);
        spot.addColorStop(1, edge);
        context.fillStyle = spot;
        context.fillRect(x + wrap - radius, y - radius, radius * 2, radius * 2);
      }
    }
  };

  const bumpMap = surface((context) => {
    context.fillStyle = '#bcbcbc';
    context.fillRect(0, 0, size, height);
    stampDimples(context, '#4d4d4d', 'transparent');
  });
  return stripes.map((stripe, index) => {
    const map = surface((context) => {
      context.fillStyle = index === 0 ? '#fffef7' : '#e6faff';
      context.fillRect(0, 0, size, height);
      context.fillStyle = stripe;
      context.fillRect(0, 82, size, 10);
      context.fillRect(0, 96, size, 38);
      context.fillRect(0, 136, size, 6);
      context.fillStyle = '#fff9ee';
      for (let i = 0; i < 4; i++) {
        context.beginPath();
        context.arc(32 + 128 * i, 114, 10, 0, 2 * Math.PI);
        context.fill();
      }
      stampDimples(context, 'rgba(64,60,79,.21)', 'transparent');
    }, true);
    return new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.032, color: 0xffffff, roughness: 0.27, emissive: 0x20232a });
  });
}

export function makeEffects(scene: T.Scene) {
  const particles = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), COUNT);
  particles.frustumCulled = false;
  particles.count = 0;
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(particles);
  const active: Array<{
    x: number; y: number; z: number; vx: number; vy: number; vz: number;
    age: number; life: number; gravity: number; size: number; tint: T.Color;
  }> = [];
  const transform = new T.Object3D();
  const tint = new T.Color();
  const reduce = reducedMotion();

  const ripple = new T.RingGeometry(0.935, 1, 48).rotateX(-Math.PI / 2);
  const waves = Array.from({ length: 8 }, () => {
    const mesh = new T.Mesh(ripple, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, age: 0, duration: 0, radius: 0 };
  });
  let cursor = 0;

  function spawn(particle: typeof active[number]) {
    if (active.length < COUNT) active.push(particle);
  }

  function burst(kind: Burst, point: Point, height: number, playerColor: string) {
    const win = kind === 'cup';
    const wet = kind === 'splash';
    if (!reduce) {
      const wave = waves[cursor++ % waves.length];
      wave.age = 0;
      wave.duration = win ? 0.69 : wet ? 0.54 : 0.26;
      wave.radius = win ? 1.42 : wet ? 0.92 : 0.48;
      wave.mesh.position.set(point.x, height + 0.055, point.z);
      wave.mesh.material.color.set(win ? '#ffdf56' : wet ? '#94faff' : '#fff9d1');
      wave.mesh.visible = true;
    }
    const count = reduce ? 4 : win ? 64 : wet ? 25 : kind === 'bounce' ? 8 : 14;
    for (let i = 0; i < count; i++) {
      const angle = (i + Math.random() * 0.5) * Math.PI * 2 / count;
      const spread = win ? 2.1 : wet ? 1.4 : 1.15;
      const speed = spread * (0.55 + Math.random() * 0.8);
      const colors = kind === 'splash' ? ['#4dd6ec', '#c4ffff', '#64e1e0']
        : kind === 'cup' ? ['#ffe067', '#73e6b4', playerColor, '#ff6982', '#a885ff', '#fffde9'] : ['#fff2a1', '#fff9e5', playerColor];
      spawn({
        ...point, y: height + 0.045, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
        vy: (win ? 3.6 : wet ? 2.1 : 1.15) + Math.random() * 1.25, gravity: 8.5,
        size: (win ? 0.094 : 0.058) * (0.7 + Math.random() * 0.6),
        tint: new T.Color(colors[i % colors.length]), age: 0, life: win ? 1.22 : 0.55,
      });
    }
  }

  function trail(point: Point, height: number, color: string) {
    if (reduce) return;
    spawn({ ...point, y: height + 0.06, vx: 0, vy: 0.07, vz: 0, gravity: 0, size: 0.056,
      tint: tint.set(color).clone(), age: 0, life: 0.32 });
  }

  function update(delta: number) {
    for (const wave of waves) {
      if (!wave.mesh.visible) continue;
      wave.age += delta;
      const t = Math.min(1, wave.age / wave.duration);
      wave.mesh.visible = t < 1;
      wave.mesh.scale.setScalar(0.18 + wave.radius * (1 - (1 - t) ** 2));
      wave.mesh.material.opacity = 0.92 * (1 - t);
    }
    let visible = 0;
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.age += delta;
      if (p.age >= p.life) {
        active.splice(i, 1);
        continue;
      }
      p.x += p.vx * delta;
      p.z += p.vz * delta;
      p.y += p.vy * delta;
      p.vy -= p.gravity * delta;
      if (p.y < 0 && p.gravity > 0) { p.age = p.life; continue; }
      transform.position.set(p.x, p.y, p.z);
      transform.rotation.set(p.age * 5 + i, p.age * 7, i);
      const scale = p.size * (1 - p.age / p.life);
      if (p.life > 1) transform.scale.set(scale, scale * 1.55, scale * 0.2);
      else transform.scale.set(scale, scale * 0.72, scale);
      transform.updateMatrix();
      particles.setMatrixAt(visible, transform.matrix);
      particles.setColorAt(visible++, p.tint);
    }
    particles.count = visible;
    if (visible) {
      particles.instanceMatrix.needsUpdate = true;
      if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    }
  }

  return { burst, trail, update, clear() {
    active.length = 0;
    particles.count = 0;
    waves.forEach(({ mesh }) => { mesh.visible = false; });
  } };
}

// Taper the local player's wake by time so it looks the same at different refresh rates.
export function makeWake(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(48 * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const indices: number[] = [];
  for (let i = 0; i < 46; i += 2) indices.push(i, i+1, i+2, i+1, i+3, i+2);
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({ transparent: true, opacity: 0.56, side: T.DoubleSide, depthWrite: false });
  const ribbon = new T.Mesh(geometry, material);
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  scene.add(ribbon);
  const history: Array<{ x: number; y: number; z: number; time: number }> = [];
  const reduce = reducedMotion();
  return (ball: T.Vector3, now: number, color: string, reset: boolean) => {
    if (reduce) return;
    ribbon.visible = false;
    if (reset) history.length = 0;
    while (history.length && now - history[0].time > 170) history.shift();
    const last = history.at(-1);
    if (!last || Math.hypot(last.x - ball.x, last.z - ball.z) > 0.018) {
      history.push({ x: ball.x, y: ball.y, z: ball.z, time: now });
      if (history.length > 24) history.shift();
    }
    if (history.length < 2) return;
    material.color.set(color);
    for (const [i, p] of history.entries()) {
      const a = history[Math.max(0, i - 1)];
      const b = history[Math.min(history.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      const k = 0.107 * (1 - (now - p.time) / 170) / Math.max(0.001, Math.hypot(dx, dz));
      positions.setXYZ(2*i, p.x + dz*k, p.y - 0.09, p.z - dx*k);
      positions.setXYZ(2*i+1, p.x - dz*k, p.y - 0.09, p.z + dx*k);
    }
    geometry.setDrawRange(0, (history.length - 1) * 6);
    positions.needsUpdate = true;
    ribbon.visible = true;
  };
}
