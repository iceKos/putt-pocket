import * as T from 'three';
import { bevel, contact, edgeShadows, medallion, paint, stamps } from './craft';
import { fjordWind, gateClearsBall, hanokGateLift } from './golf';
import { alternateCourses, type CourseObstacle, type CourseRail, type Zone } from './alternate-courses';

const colors = {
  cedar: [0x773b31, 0xca614b, 0x463c35],
  marble: [0xc39176, 0xf0d1a5, 0x9d705b],
  sandstone: [0xb37b43, 0xf2c77d, 0x664b33],
  rampart: [0x756f65, 0xc7ac83, 0x7e4434],
  hanok: [0xb5a899, 0xd8bd86, 0x387163],
} as const;
const material = (color: number) => paint(color);

function mesh(parent: T.Object3D, geometry: T.BufferGeometry, color: number, x: number, y: number, z: number) {
  const model = new T.Mesh(geometry, material(color));
  model.position.set(x, y, z);
  model.castShadow = model.receiveShadow = true;
  parent.add(model);
  return model;
}

function box(parent: T.Object3D, color: number, x: number, y: number, z: number, width: number, height: number, depth: number) {
  const model = mesh(parent, bevel(width, height, depth), color, x, y, z);
  model.scale.set(width, height, depth);
  return model;
}

function barrier(parent: T.Group, { from, to, radius, style }: CourseRail, isGate = false) {
  const group = new T.Group();
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const width = Math.hypot(dx, dz);
  group.position.set((from.x + to.x) / 2, 0, (from.z + to.z) / 2);
  group.rotation.y = -Math.atan2(dz, dx);
  parent.add(group);
  const [body, trim, accent] = colors[style];
  const height = style === 'cedar' ? 0.33 : 0.48;
  const beam = box(group, body, 0, height / 2, 0, width, height, radius * 2);
  if (style === 'cedar' || style === 'hanok') beam.material = paint(body, 'wood');
  box(group, accent, 0, height - 0.056, 0, width, 0.055, radius * 2.06);
  box(group, trim, 0, height + 0.025, 0, width + 0.10, 0.073, radius * 2.10);
  if (isGate) {
    box(group, accent, 0, 0.26, 0, width, 0.072, radius * 2.06);
    return group;
  }
  edgeShadows(group, [-1, 1].map((sign) => ({
    from: { x: -sign * width / 2, z: sign * radius },
    to: { x: sign * width / 2, z: sign * radius },
  })));
  const bays = Math.max(2, Math.ceil(width / 0.56));
  const studs = stamps(group, new T.CylinderGeometry(1, 1, 1, 8), bays + 1);
  for (let i = 0; i <= bays; i++) {
    const x = width * (i / bays - 0.5);
    const postHeight = style === 'rampart' ? 0.67 : style === 'cedar' ? 0.57 : 0.53;
    studs(i === 0 || i === bays ? 0xffca4d : accent, x, Math.max(height + 0.063, postHeight) + 0.018,
      0, 0.064, 0.043, 0.064);
    box(group, i % 2 ? body : trim, x, postHeight * 0.5, 0, 0.18, postHeight, radius * 2.03);
    if (style === 'rampart' && (i === 0 || i === bays)) {
      box(group, accent, x, 0.74, 0, 0.10, 0.22, 0.10);
      mesh(group, new T.SphereGeometry(0.126, 9, 6), 0xe75b3a, x, 0.89, 0);
    }
  }
  if (style === 'hanok') {
    for (const side of [-1, 1]) {
      box(group, accent, 0, 0.53, side * 0.11, width + 0.12, 0.063, 0.27).rotation.x = side * 0.24;
    }
  }
  return group;
}

function sceneryObstacle(parent: T.Group, { x, z, radius, style }: CourseObstacle) {
  contact(parent, x, 0.017, z, radius * 1.5);
  if (style === 'glacier' || style === 'stone' || style === 'breakwater') {
    const dark = style === 'stone' ? 0x887653 : style === 'glacier' ? 0x289bc9 : 0x587487;
    const light = style === 'stone' ? 0xb19c73 : style === 'glacier' ? 0xdeffff : 0xc5e9fa;
    const rock = mesh(parent, new T.DodecahedronGeometry(radius, 0), dark, x, 0.19, z);
    rock.scale.y = 0.83;
    if (style === 'glacier') rock.material = paint(dark, 'glaze');
    const shards = stamps(parent, new T.OctahedronGeometry(1), 5, true);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      shards(i % 2 ? light : dark, x + radius * 0.61 * Math.cos(a), 0.155, z + radius * 0.61 * Math.sin(a),
        radius * 0.32, style === 'glacier' ? 0.36 + i * 0.04 : 0.19, radius * 0.36, -a, -0.19);
    }
    mesh(parent, new T.DodecahedronGeometry(radius * 0.71, 0), light, x - 0.04, 0.37, z - 0.04).scale.y = 0.38;
    return;
  }
  if (style === 'obelisk') {
    mesh(parent, new T.CylinderGeometry(radius * 0.58, radius, 0.20, 4), 0xca9254, x, 0.10, z);
    mesh(parent, new T.CylinderGeometry(radius * 0.41, radius * 0.58, 0.75, 4), 0xdcaf71, x, 0.52, z);
    mesh(parent, new T.CylinderGeometry(radius * 0.58, radius * 0.64, 0.076, 4), 0x177988, x, 0.27, z);
    mesh(parent, new T.CylinderGeometry(radius * 0.45, radius * 0.48, 0.062, 4), 0x177988, x, 0.85, z);
    mesh(parent, new T.ConeGeometry(radius * 0.42, 0.26, 4), 0xf4cd8c, x, 1.01, z);
    return;
  }
  const mosaic = style === 'mosaic';
  const height = mosaic ? 0.17 : 0.59;
  mesh(parent, new T.CylinderGeometry(radius, radius, 0.17, 16), mosaic ? 0x337e80 : 0xb38a6c, x, 0.085, z);
  mesh(parent, new T.CylinderGeometry(radius * 0.85, radius * 0.90, height, 16), mosaic ? 0x216369 : 0xd9b297, x, height / 2 + 0.13, z);
  mesh(parent, new T.CylinderGeometry(radius * 0.87, radius * 0.85, 0.074, 16), mosaic ? 0xe69c57 : 0xf2d5a4, x, height + 0.16, z);
  medallion(parent, x, height + 0.204, z, radius * 0.8, mosaic ? 0x13587e : 0xb3372c);
}

function surface(parent: T.Group, { kind, outline }: Zone, course: number) {
  const shape = new T.Shape(outline.map(({ x, z }) => new T.Vector2(x, -z)));
  const colors = { water: 0x43969b, ice: 0x91c8d4, sand: 0xd9a772, wind: 0x557f7d };
  const floorColor = kind === 'water' && course === 1 ? 0x2e697e : colors[kind];
  const floor = mesh(parent, new T.ShapeGeometry(shape), floorColor, 0, kind === 'water' ? -0.025 : 0.010, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  if (kind === 'ice') {
    floor.material = paint(0x82d9f5, 'glaze');
    const [topLeft, , bottomRight] = outline;
    for (let i = 1; i <= 5; i++) {
      const x = T.MathUtils.lerp(topLeft.x, bottomRight.x, i / 6);
      const z = T.MathUtils.lerp(topLeft.z, bottomRight.z, i % 2 ? 0.34 : 0.68);
      box(parent, 0xd3ebec, x, 0.018, z, 0.32, 0.006, 0.025).rotation.y = 0.30;
    }
  }
  if (kind === 'sand') {
    const [a, , b] = outline;
    const lines = stamps(parent, new T.BoxGeometry(), 8);
    for (let i = 0; i < 8; i++) {
      lines(0xf8cd98, (a.x + b.x) / 2, 0.012, a.z + (i + 0.5) * (b.z - a.z) / 8, b.x - a.x - 0.15, 0.003, 0.018);
    }
  }
  if (kind !== 'water') return;
  if (course !== 1) {
    const deep = new T.Mesh(new T.ShapeGeometry(shape), paint(0x137b93, 'glaze'));
    const shimmer = stamps(parent, new T.OctahedronGeometry(1), 34);
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4;
      const r = 0.35 + (i % 8) * 0.075;
      shimmer(i % 2 ? 0x54bac0 : 0x8edfdf, 2.38 * r * Math.cos(a), -0.008,
        1.65 * r * Math.sin(a), 0.07 + (i % 4) * 0.033, 0.003, 0.019);
    }
    deep.scale.set(0.72, 0.70, 1);
    deep.rotation.x = -Math.PI / 2;
    deep.position.y = -0.017;
    parent.add(deep);
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    box(parent, 0x7cafad, (a.x + b.x) / 2, 0.004, (a.z + b.z) / 2, Math.hypot(dx, dz), 0.006, 0.043)
      .rotation.y = -Math.atan2(dz, dx);
  }
}

export function decorateAlternate(parent: T.Group, index: number) {
  const { rails = [], gates = [], zones = [], obstacles = [] } = alternateCourses[index];
  zones.forEach((zone) => surface(parent, zone, index));
  rails.forEach((rail) => barrier(parent, rail));
  obstacles.forEach((obstacle) => sceneryObstacle(parent, obstacle));
  const animateGates = gates.map((gate) => {
    const door = barrier(parent, gate, true);
    const tint = new T.MeshBasicMaterial({ color: 0xe5b35c });
    const light = new T.Mesh(new T.BoxGeometry(0.15, 0.04, 0.15), tint);
    door.add(light);
    light.position.y = 0.53;
    return (seconds: number) => {
      const lift = hanokGateLift(seconds, gate.phase);
      door.position.y = lift;
      tint.color.setHex(gateClearsBall(lift) ? 0x75e7bd : 0xe5b35c);
    };
  });
  if (index !== 9) return (seconds: number) => animateGates.forEach((animate) => animate(seconds));

  const arrows = [-1.26, 0, 1.25].map((x) => {
    const arrow = new T.Group();
    arrow.position.set(x, 0.023, 0);
    parent.add(arrow);
    box(arrow, 0x9be4d9, -0.091, 0, 0, 0.22, 0.009, 0.045).rotation.y = -0.68;
    box(arrow, 0x9be4d9, 0.091, 0, 0, 0.22, 0.009, 0.045).rotation.y = 0.68;
    return arrow;
  });
  return (seconds: number) => {
    const gust = fjordWind(seconds);
    for (const arrow of arrows) {
      arrow.rotation.y = gust >= 0 ? 0 : Math.PI;
      arrow.visible = Math.abs(gust) > 0.12;
    }
  };
}
