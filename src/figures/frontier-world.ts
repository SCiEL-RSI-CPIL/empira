import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { url, taskUrl } from "../lib/url";

interface Row {
  id: string;
  name: string;
  area: string | null;
  record: { value: string | number; holder: string; by: string };
  approaches: { name: string; value: number | string }[];
  arena: { system: string; value: number | string; status: string | null } | null;
  url?: string;
}
interface Column { row: Row; x: number; z: number; s: number; kind: string; reached: boolean; island: number }
interface Island {
  key: string; name: string; tint: string; hint: [number, number]; rows: Row[];
  w: number; d: number; x: number; z: number; depth: number;
}

const AI_TONES = ["#3d63d6", "#4f78e6", "#2f52bd", "#6a8cf0"];
const HUMAN_TONES = ["#ec8a58", "#f3a65f", "#dd6f4f", "#f2be7c", "#e9967a"];
const ARENA = "#2fae6a";

const FIELDS: { key: string; name: string; tint: string; hint: [number, number] }[] = [
  { key: "matmul", name: "Matrix multiplication", tint: "#5b7fd6", hint: [-12, 0] },
  { key: "comb", name: "Combinatorics", tint: "#c0782f", hint: [1, -3] },
  { key: "packing", name: "Packing", tint: "#169bab", hint: [13, -4] },
  { key: "analysis", name: "Analysis", tint: "#b8423f", hint: [10, 7] },
  { key: "tcs", name: "Theoretical CS", tint: "#6b5aa6", hint: [-1, 9] },
  { key: "materials", name: "Materials", tint: "#7a8aa0", hint: [-13, 11] },
  { key: "chemistry", name: "Chemistry", tint: "#3f8a52", hint: [21, 3] },
  { key: "biology", name: "Biology", tint: "#c2577f", hint: [21, 12] },
  { key: "optimization", name: "Optimization", tint: "#d4a017", hint: [-8, -12] },
  { key: "software", name: "Software", tint: "#4b5563", hint: [5, -13] },
  { key: "systems", name: "Systems & hardware", tint: "#6b7f99", hint: [19, -12] },
];

function fieldOf(r: Row): string {
  const n = r.name.toLowerCase();
  if (n.includes("matrix multiplication")) return "matmul";
  if (/circle|hexagon|packing|spherical code|kissing|cube/.test(n)) return "packing";
  if (/autocorrelation|uncertainty|constant|bound|overlap/.test(n)) return "analysis";
  return (
    { mathematics: "comb", theoretical_computer_science: "tcs", materials_science: "materials", chemistry: "chemistry",
      biology: "biology", optimization: "optimization", software_engineering: "software", systems_and_hardware: "systems" } as
      Record<string, string>
  )[r.area || ""] || "comb";
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);

function figure(key: string, tint: string): THREE.Object3D {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.35, metalness: 0.1 });
  const light = new THREE.MeshStandardMaterial({ color: new THREE.Color(tint).lerp(new THREE.Color("#ffffff"), 0.55), roughness: 0.4 });
  const ball = (r: number, x: number, y: number, z: number, m = mat) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m);
    s.position.set(x, y, z);
    g.add(s);
    return s;
  };
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r = 0.05, m = light) => {
    const len = a.distanceTo(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m);
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(c);
  };
  switch (key) {
    case "matmul": {
      for (let i = 0; i < 3; i += 1)
        for (let j = 0; j < 3; j += 1)
          for (let k = 0; k < 3; k += 1)
            if ((i + j + k) % 2 === 0) {
              const b = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 2, 0.06), (i + j) % 2 ? mat : light);
              b.position.set((i - 1) * 0.48, (j - 1) * 0.48, (k - 1) * 0.48);
              g.add(b);
            }
      break;
    }
    case "packing": {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 10, 48), light);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      [[0, 0, 0.42], [0.55, 0.3, 0.33], [-0.5, 0.35, 0.3], [0.1, -0.6, 0.32], [-0.45, -0.4, 0.22], [0.6, -0.35, 0.2]].forEach(([x, z, r]) =>
        ball(r, x, r - 0.4, z));
      break;
    }
    case "analysis": {
      const pts = Array.from({ length: 60 }, (_, i) => {
        const t = (i / 59) * Math.PI * 3;
        return new THREE.Vector3(t / 3 - Math.PI / 2, Math.sin(t) * 0.45, 0);
      });
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.08, 10), mat));
      rod(new THREE.Vector3(-1.7, -0.6, 0), new THREE.Vector3(1.7, -0.6, 0), 0.03);
      break;
    }
    case "comb": {
      const v = Array.from({ length: 5 }, (_, i) => new THREE.Vector3(Math.cos((i / 5) * Math.PI * 2) * 0.8, Math.sin((i / 5) * Math.PI * 2) * 0.8, 0));
      for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) rod(v[i], v[j], 0.035);
      v.forEach((p) => ball(0.16, p.x, p.y, p.z));
      break;
    }
    case "tcs": {
      const box = new THREE.BoxGeometry(1.1, 1.1, 1.1);
      const pos = box.attributes.position;
      const corners = new Set<string>();
      for (let i = 0; i < pos.count; i += 1) corners.add([pos.getX(i), pos.getY(i), pos.getZ(i)].map((x) => x.toFixed(2)).join(","));
      const cs = [...corners].map((c) => new THREE.Vector3(...(c.split(",").map(Number) as [number, number, number])));
      for (let i = 0; i < cs.length; i += 1)
        for (let j = i + 1; j < cs.length; j += 1) if (cs[i].distanceTo(cs[j]) < 1.15) rod(cs[i], cs[j], 0.035);
      cs.forEach((p, i) => ball(0.11, p.x, p.y, p.z, i % 3 ? light : mat));
      break;
    }
    case "materials": {
      const lattice: THREE.Vector3[] = [];
      for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) for (let k = -1; k <= 1; k += 2) lattice.push(new THREE.Vector3(i * 0.5, j * 0.5, k * 0.5));
      for (let i = 0; i < 8; i += 1) for (let j = i + 1; j < 8; j += 1) if (lattice[i].distanceTo(lattice[j]) < 1.05) rod(lattice[i], lattice[j], 0.03);
      lattice.forEach((p) => ball(0.12, p.x, p.y, p.z, light));
      ball(0.2, 0, 0, 0);
      break;
    }
    case "chemistry": {
      const ring = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.cos((i / 6) * Math.PI * 2) * 0.62, 0, Math.sin((i / 6) * Math.PI * 2) * 0.62));
      ring.forEach((p, i) => {
        rod(p, ring[(i + 1) % 6], 0.05);
        ball(0.16, p.x, p.y, p.z);
        const out = p.clone().multiplyScalar(1.6);
        rod(p, out, 0.03);
        ball(0.1, out.x, out.y, out.z, light);
      });
      g.rotation.x = 0.9;
      break;
    }
    case "biology": {
      for (let i = 0; i < 14; i += 1) {
        const t = (i / 13) * Math.PI * 2.4;
        const y = i * 0.12 - 0.8;
        const a = new THREE.Vector3(Math.cos(t) * 0.42, y, Math.sin(t) * 0.42);
        const b = new THREE.Vector3(-Math.cos(t) * 0.42, y, -Math.sin(t) * 0.42);
        ball(0.09, a.x, a.y, a.z);
        ball(0.09, b.x, b.y, b.z, light);
        if (i % 2 === 0) rod(a, b, 0.025);
      }
      break;
    }
    case "optimization": {
      const pts = [[-0.9, 0, -0.3], [-0.4, 0, 0.5], [0.2, 0, -0.1], [0.7, 0, 0.6], [1.0, 0, -0.4]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 8), light));
      pts.forEach((p, i) => {
        const pin = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.4, 16), i === pts.length - 1 ? mat : light);
        pin.position.set(p.x, 0.2, p.z);
        pin.rotation.x = Math.PI;
        g.add(pin);
      });
      break;
    }
    case "software": {
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.17, 12, 32), mat);
      g.add(gear);
      for (let i = 0; i < 8; i += 1) {
        const t = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.3, 0.3, 2, 0.04), mat);
        const a = (i / 8) * Math.PI * 2;
        t.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
        t.rotation.z = a;
        g.add(t);
      }
      break;
    }
    default: {
      const chip = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.18, 1.1, 2, 0.05), mat);
      g.add(chip);
      const core = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.08, 0.5, 2, 0.03), light);
      core.position.y = 0.12;
      g.add(core);
      for (let i = 0; i < 4; i += 1)
        for (const s of [-1, 1]) {
          const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.25), light);
          p1.position.set(-0.36 + i * 0.24, 0, s * 0.66);
          g.add(p1);
          const p2 = p1.clone();
          p2.rotation.y = Math.PI / 2;
          p2.position.set(s * 0.66, 0, -0.36 + i * 0.24);
          g.add(p2);
        }
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

function gradient(geo: THREE.BufferGeometry, top: number, bottom: number, from: THREE.Color, to: THREE.Color): THREE.BufferGeometry {
  const p = geo.attributes.position;
  const colors: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    const u = Math.min(1, Math.max(0, (top - p.getY(i)) / (top - bottom)));
    c.copy(from).lerp(to, u * u);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function glowTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.45, "rgba(255,255,255,0.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rand = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export async function mount(): Promise<void> {
  const root = document.getElementById("frontier-world");
  if (!root) return;
  const response = await fetch(url("/data/frontier.json"));
  if (!response.ok) return;
  const data = (await response.json()) as { rows: Row[]; approaches: { name: string; records: number; reached: number }[] };
  const rows = data.rows;
  const big = document.getElementById("fw-big");
  if (big) {
    const get = (n: string) => data.approaches.find((a) => a.name === n);
    const ae = get("AlphaEvolve");
    const sc = get("SCiEL");
    const ppl = get("People");
    big.innerHTML = `<span><b>${rows.length}</b> open-problem tasks with a record</span>` +
      `<span><b>${data.approaches.length}</b> approaches on the board</span>` +
      (ae ? `<span><b>${ae.records}</b> records held by AlphaEvolve</span>` : "") +
      (sc ? `<span><b>${sc.reached}</b> records set or reached by SCiEL</span>` : "") +
      (ppl ? `<span><b>${ppl.records}</b> still held by people</span>` : "");
  }

  const islands: Island[] = FIELDS.map((f) => {
    const members = rows.filter((r) => fieldOf(r) === f.key).sort((a, b) => a.record.holder.localeCompare(b.record.holder));
    const depth = Math.max(1, Math.min(7, Math.ceil(Math.sqrt(members.length * 1.2))));
    const w = Math.ceil(members.length / depth);
    return { ...f, rows: members, depth, w: w + 2.6, d: depth + 1.4, x: f.hint[0] * 1.15, z: f.hint[1] * 1.6 };
  }).filter((i) => i.rows.length);
  for (let pass = 0; pass < 300; pass += 1)
    for (let a = 0; a < islands.length; a += 1)
      for (let b = a + 1; b < islands.length; b += 1) {
        const A = islands[a];
        const B = islands[b];
        const ox = (A.w + B.w) / 2 + 2.6 - Math.abs(A.x - B.x);
        const oz = (A.d + B.d) / 2 + 4.2 - Math.abs(A.z - B.z);
        if (ox <= 0 || oz <= 0) continue;
        const wa = B.rows.length / (A.rows.length + B.rows.length);
        if (ox < oz) {
          const s = Math.sign(A.x - B.x) || 1;
          A.x += s * ox * wa;
          B.x -= s * ox * (1 - wa);
        } else {
          const s = Math.sign(A.z - B.z) || 1;
          A.z += s * oz * wa;
          B.z -= s * oz * (1 - wa);
        }
      }
  const cx = islands.reduce((s, i) => s + i.x * i.rows.length, 0) / rows.length;
  const cz = islands.reduce((s, i) => s + i.z * i.rows.length, 0) / rows.length;
  islands.forEach((i) => {
    i.x -= cx;
    i.z -= cz;
  });

  const FLOOR = -4.2;
  const TIERS = [0, 2.8, 5.6];
  const TIER_OF = [0, 1, 2, 1, 0, 2, 1, 2, 0, 2, 1];
  const level = islands.map((_, n) => TIERS[TIER_OF[n % TIER_OF.length]]);
  const islandY = (n: number, t: number) => level[n] + Math.sin(t * 0.5 + n * 1.3) * 0.08;

  const columns: Column[] = [];
  islands.forEach((isl, n) => {
    const cols = Math.ceil(isl.rows.length / isl.depth);
    isl.rows.forEach((row, i) => {
      const contenders = new Set([row.record.by, ...row.approaches.map((p) => p.name)]).size;
      columns.push({
        row,
        island: n,
        x: isl.x - 1.1 + (Math.floor(i / isl.depth) - (cols - 1) / 2),
        z: isl.z + ((i % isl.depth) - (isl.depth - 1) / 2),
        s: 1.15 + Math.min(6, contenders) * 0.09,
        kind: row.record.holder,
        reached: Boolean(row.arena && ["above", "matched", "set"].includes(row.arena.status || "")),
      });
    });
  });

  const canvas = document.createElement("canvas");
  root.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e9ef, 2.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.25);
  sun.position.set(-18, 34, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 9;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 38, bottom: -38, near: 1, far: 120 });
  scene.add(sun);

  const grid = new THREE.GridHelper(220, 110, 0xd9dde4, 0xe3e6eb);
  grid.position.y = FLOOR;
  scene.add(grid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR + 0.01;
  floor.receiveShadow = true;
  scene.add(floor);

  const slabMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const white = new THREE.Color("#ffffff");
  const glow = glowTexture();
  const groups: THREE.Group[] = [];
  const pools: THREE.Mesh[] = [];
  const figures: { obj: THREE.Object3D; phase: number }[] = [];
  islands.forEach((isl, n) => {
    const g = new THREE.Group();
    const tint = new THREE.Color(isl.tint).lerp(white, 0.45);
    const slab = new THREE.Mesh(gradient(new RoundedBoxGeometry(isl.w, 0.62, isl.d, 6, 0.2), 0.31, -0.31, white, white.clone().lerp(tint, 0.8)), slabMat);
    slab.position.set(isl.x, -0.31, isl.z);
    slab.castShadow = true;
    slab.receiveShadow = true;
    const stage = new THREE.Mesh(new RoundedBoxGeometry(isl.w - 0.5, 0.05, isl.d - 0.5, 3, 0.025),
      new THREE.MeshStandardMaterial({ color: white.clone().lerp(new THREE.Color(isl.tint), 0.06), roughness: 0.95 }));
    stage.position.set(isl.x, 0.012, isl.z);
    stage.receiveShadow = true;
    const seam = new THREE.Mesh(new RoundedBoxGeometry(isl.w + 0.04, 0.05, isl.d + 0.04, 3, 0.025),
      new THREE.MeshStandardMaterial({ color: isl.tint, emissive: isl.tint, emissiveIntensity: 0.55, roughness: 0.4 }));
    seam.position.set(isl.x, -0.5, isl.z);
    const colH = level[n] - FLOOR - 0.62;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, colH, 24), new THREE.MeshStandardMaterial({ color: "#f6f7f9", roughness: 0.7 }));
    column.position.set(isl.x, -0.62 - colH / 2, isl.z);
    column.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 32), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 }));
    foot.position.set(isl.x, -0.62 - colH, isl.z);
    foot.receiveShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.16, 40), new THREE.MeshStandardMaterial({ color: "#f4f5f8", roughness: 0.8 }));
    const px = isl.x + isl.w / 2 - 1.1;
    pedestal.position.set(px, 0.1, isl.z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    const fig = figure(isl.key, isl.tint);
    fig.scale.setScalar(0.85);
    fig.position.set(px, 1.2, isl.z);
    g.add(slab, stage, seam, column, foot, pedestal, fig);
    scene.add(g);
    groups.push(g);
    figures.push({ obj: fig, phase: n * 0.9 });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(isl.w * 1.9, isl.d * 1.9),
      new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(isl.tint).lerp(white, 0.25), transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(isl.x, FLOOR + 0.02, isl.z);
    scene.add(pool);
    pools.push(pool);
  });

  const clay = (extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.62, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color("#ffffff"), ...extra });
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const egg = new THREE.SphereGeometry(0.29, 40, 28);
  egg.scale(1, 1.18, 0.92);
  const bun = new THREE.SphereGeometry(0.3, 40, 28);
  bun.scale(1.22, 0.86, 1);
  const SHAPES = [
    { ai: true, geo: new RoundedBoxGeometry(0.5, 0.56, 0.42, 5, 0.19), h: 0.56, eyeY: 0.36, front: 0.205, gap: 0.09 },
    { ai: true, geo: new THREE.CapsuleGeometry(0.2, 0.36, 8, 24), h: 0.76, eyeY: 0.52, front: 0.185, gap: 0.075 },
    { ai: false, geo: egg, h: 0.68, eyeY: 0.43, front: 0.24, gap: 0.09 },
    { ai: false, geo: bun, h: 0.52, eyeY: 0.3, front: 0.27, gap: 0.11 },
  ];
  type Slot = { col: number; dx: number; k: number; shape: number; index: number; tone: THREE.Color; antenna: number };
  const slots: Slot[] = [];
  const counts = SHAPES.map(() => 0);
  let antennas = 0;
  const add = (col: number, ai: boolean, dx: number, k: number) => {
    const shape = ai ? (rand(col * 3.1) < 0.6 ? 0 : 1) : rand(col * 4.3) < 0.65 ? 2 : 3;
    const tones = ai ? AI_TONES : HUMAN_TONES;
    slots.push({ col, dx, k, shape, index: counts[shape]++, tone: new THREE.Color(tones[Math.floor(rand(col * 1.7 + (ai ? 0 : 9)) * tones.length)]), antenna: ai ? antennas++ : -1 });
  };
  columns.forEach((c, i) => {
    if (c.kind === "ai") add(i, true, 0, 1);
    else if (c.kind === "mixed") {
      add(i, true, -0.19, 0.78);
      add(i, false, 0.19, 0.78);
    } else add(i, false, 0, 1);
  });
  const bodies = SHAPES.map((sh, j) => inst(sh.geo, clay(), counts[j]));
  const eyeWhites = inst(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 }), slots.length * 2, false);
  const pupils = inst(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshStandardMaterial({ color: "#1c1d22", roughness: 0.2 }), slots.length * 2, false);
  const stalks = inst(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), new THREE.MeshStandardMaterial({ color: "#9aa3b2" }), antennas, false);
  const bulbs = inst(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#9fd2ff", emissiveIntensity: 0.6 }), antennas, false);
  const rings = inst(new THREE.RingGeometry(0.3, 0.37, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ARENA, transparent: true, opacity: 0.85 }), columns.length, false);

  const labelLayer = document.createElement("div");
  labelLayer.className = "fw-labels";
  root.append(labelLayer);
  const islandLabels = islands.map((isl, n) => {
    const el = document.createElement("div");
    el.className = "fw-island";
    const aiN = isl.rows.filter((r) => r.record.holder === "ai").length;
    const mixN = isl.rows.filter((r) => r.record.holder === "mixed").length;
    const huN = isl.rows.length - aiN - mixN;
    const reached = isl.rows.filter((r) => r.arena && ["above", "matched", "set"].includes(r.arena.status || "")).length;
    const share = aiN / isl.rows.length;
    const status = share >= 0.4 ? ["AI frontier", "s-ai"] : reached ? [`${reached} reached in the arena`, "s-arena"] : aiN + mixN ? ["mostly people", "s-mixed"] : ["people's ground", "s-people"];
    el.innerHTML = `<p><i style="background:${isl.tint}"></i>${esc(isl.name)}<b>${isl.rows.length}</b></p>` +
      `<div class="fwi-bar"><s style="flex:${aiN};background:#3d63d6"></s><s style="flex:${mixN};background:#9a8fd0"></s><s style="flex:${huN};background:#ec8a58"></s></div>` +
      `<em class="${status[1]}">${status[0]}</em>`;
    labelLayer.append(el);
    return { el, n, p: new THREE.Vector3(isl.x - 0.6, 0, isl.z - isl.d / 2) };
  });
  const card = document.createElement("div");
  card.className = "fw-card";
  card.hidden = true;
  root.append(card);

  let focusKind: string | null = null;
  let hover = -1;
  let grow = 0;
  let started = false;
  let clock = 0;
  let yaw = -0.62;
  let pitch = 0.5;
  const lift = columns.map(() => 0);
  const dim = new THREE.Color("#e9ecf1");
  const tmp = new THREE.Color();
  const m = new THREE.Matrix4();
  const body = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const back = (u: number) => {
    const c1 = 1.7;
    const x = Math.min(1, Math.max(0, u)) - 1;
    return 1 + (c1 + 1) * x * x * x + c1 * x * x;
  };
  const isOff = (c: Column) => Boolean(focusKind && c.kind !== focusKind && !(focusKind === "arena" && c.reached));

  const pose = (col: number, dx: number, k: number, h: number, eyeY: number, front: number, gap: number, t: number, eyeIndex: number) => {
    const c = columns[col];
    const g = back(grow * 1.6 - ((c.x + 30) / 60) * 0.6 - rand(col) * 0.15);
    const s = Math.max(0.001, c.s * k * g);
    const breathe = Math.sin(t * 2 + col) * 0.025;
    const y = islandY(c.island, t) + lift[col] + Math.abs(Math.sin(t * 3 + col)) * (col === hover ? 0.06 : 0);
    const turn = yaw + Math.sin(t * 0.4 + col * 1.3) * 0.18;
    q.setFromAxisAngle(yAxis, turn);
    body.compose(pos.set(c.x, y, c.z), q, scl.set(s * (1 - breathe * 0.5), s * (1 + breathe), s * (1 - breathe * 0.5)));
    body.multiply(local.makeTranslation(dx / k, 0, 0));
    const blink = (t * 0.33 + rand(col * 5.1) * 4) % 4 < 0.1 ? 0.12 : 1;
    for (const side of [-1, 1]) {
      eyeWhites.setMatrixAt(eyeIndex, m.copy(body).multiply(local.compose(pos.set(side * gap, eyeY, front), q.identity(), scl.set(1, blink, 0.6))));
      pupils.setMatrixAt(eyeIndex, m.copy(body).multiply(local.compose(pos.set(side * gap, eyeY - 0.005, front + 0.04), q.identity(), scl.set(1, blink, 0.6))));
      eyeIndex += 1;
    }
    return { body: m.copy(body).multiply(local.makeTranslation(0, h / 2, 0)).clone(), top: body.clone() };
  };

  const update = (dt: number, t: number) => {
    clock = t;
    if (started) grow = Math.min(1, grow + dt / 2);
    groups.forEach((g, n) => {
      g.position.y = islandY(n, t);
    });
    columns.forEach((_, i) => {
      lift[i] += ((i === hover ? 0.22 : 0) - lift[i]) * Math.min(1, dt * 12);
    });
    slots.forEach((sl, k) => {
      const sh = SHAPES[sl.shape];
      const r = pose(sl.col, sl.dx, sl.k, sh.h, sh.eyeY, sh.front, sh.gap, t, k * 2);
      bodies[sl.shape].setMatrixAt(sl.index, r.body);
      bodies[sl.shape].setColorAt(sl.index, tmp.copy(sl.tone).lerp(dim, isOff(columns[sl.col]) ? 0.85 : 0));
      if (sl.antenna >= 0) {
        stalks.setMatrixAt(sl.antenna, m.copy(r.top).multiply(local.makeTranslation(0, sh.h + 0.06, 0)));
        bulbs.setMatrixAt(sl.antenna, m.copy(r.top).multiply(local.makeTranslation(0, sh.h + 0.14 + Math.sin(t * 3 + sl.col) * 0.01, 0)));
      }
    });
    columns.forEach((c, i) => {
      const show = c.reached && grow > 0.6 && (!focusKind || focusKind === "arena" || !isOff(c));
      const y = islandY(c.island, t) + 0.015;
      rings.setMatrixAt(i, show ? m.compose(pos.set(c.x, y, c.z), q.identity(), scl.setScalar(c.s * (1 + Math.sin(t * 2 + i) * 0.04))) : m.makeScale(0, 0, 0));
    });
    for (const mesh of [...bodies, eyeWhites, pupils, stalks, bulbs, rings]) mesh.instanceMatrix.needsUpdate = true;
    for (const mesh of bodies) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    for (const f of figures) {
      f.obj.rotation.y = t * 0.3 + f.phase;
      f.obj.position.y = 1.2 + Math.sin(t * 0.8 + f.phase) * 0.08;
    }
  };

  let vYaw = 0;
  let width = 0;
  let height = 0;
  const span = Math.max(...islands.map((i) => Math.abs(i.x) + i.w / 2), ...islands.map((i) => Math.abs(i.z) + i.d / 2));
  const resize = () => {
    width = root.clientWidth;
    height = root.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(root);
  const place = () => {
    const radius = span * (width < 760 ? 5.6 : 4.05);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * radius, Math.sin(pitch) * radius, Math.cos(yaw) * Math.cos(pitch) * radius);
    camera.lookAt(width > 760 ? -span * 0.2 : 0, 2.2, -0.6);
  };

  let drag: { x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointerup", () => {
    drag = null;
  });
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  canvas.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect();
    if (drag) {
      vYaw = -(e.clientX - drag.x) * 0.004;
      yaw = Math.max(-1.5, Math.min(0.5, yaw + vYaw));
      pitch = Math.max(0.35, Math.min(1.15, pitch + (e.clientY - drag.y) * 0.003));
      drag = { x: e.clientX, y: e.clientY };
      card.hidden = true;
      return;
    }
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(bodies)[0];
    const shape = hit ? bodies.findIndex((b) => b === hit.object) : -1;
    hover = !hit || hit.instanceId == null ? -1 : slots.find((sl) => sl.shape === shape && sl.index === hit.instanceId)?.col ?? -1;
    canvas.style.cursor = hover >= 0 ? "pointer" : "grab";
    if (hover < 0) {
      card.hidden = true;
      return;
    }
    const row = columns[hover].row;
    const field = islands.find((i) => i.key === fieldOf(row));
    const kind = ({ ai: "AI system", human: "People", mixed: "People with AI" } as Record<string, string>)[row.record.holder] || "";
    card.innerHTML =
      `<p class="fw-card-k">${esc(field?.name || "")}</p><p class="fw-card-n">${esc(row.name)}</p>` +
      `<p class="fw-card-r"><b>${esc(String(row.record.value))}</b><span>${esc(row.record.by)}${kind ? ` · ${kind}` : ""}</span></p>` +
      (row.approaches.length ? `<p class="fw-card-a">${row.approaches.filter((a) => !row.arena || a.name !== row.arena.system).slice(0, 4).map((a) => `${esc(a.name)} <span>${esc(String(a.value))}</span>`).join("<br>")}</p>` : "") +
      (row.arena ? `<p class="fw-card-s s-${esc(row.arena.status || "below")}">${esc(row.arena.system)} ${esc(String(row.arena.value))}</p>` : "");
    card.hidden = false;
    card.style.left = `${Math.min(e.clientX - r.left + 18, r.width - 300)}px`;
    card.style.top = `${Math.max(12, Math.min(e.clientY - r.top - 20, r.height - card.offsetHeight - 12))}px`;
  });
  canvas.addEventListener("pointerleave", () => {
    hover = -1;
    card.hidden = true;
  });
  canvas.addEventListener("click", () => {
    if (hover < 0) return;
    const row = columns[hover].row;
    location.href = row.id ? taskUrl(row.id) : row.url || "#board";
  });

  const band = root.closest("figure") || root;
  band.querySelectorAll<HTMLElement>("[data-kind]").forEach((item) => {
    const set = (k: string | null) => {
      focusKind = k;
      band.querySelectorAll<HTMLElement>("[data-kind]").forEach((x) => x.classList.toggle("off", Boolean(k) && x.dataset.kind !== k));
    };
    item.addEventListener("mouseenter", () => set(item.dataset.kind || null));
    item.addEventListener("mouseleave", () => set(null));
    item.addEventListener("focus", () => set(item.dataset.kind || null));
    item.addEventListener("blur", () => set(null));
  });

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) grow = 1;
  let visible = false;
  new IntersectionObserver((entries) => {
    visible = entries.some((x) => x.isIntersecting);
    if (visible) started = true;
  }, { threshold: 0.2 }).observe(root);

  const v = new THREE.Vector3();
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible) return;
    if (!drag && Math.abs(vYaw) > 1e-4) {
      vYaw *= 0.92;
      yaw = Math.max(-1.5, Math.min(0.5, yaw + vYaw));
    }
    place();
    update(dt, reduce ? 0 : now / 1000);
    pools.forEach((p, n) => {
      (p.material as THREE.MeshBasicMaterial).opacity = 0.28 + (islandY(n, clock) - level[n]) * 0.5;
    });
    renderer.render(scene, camera);
    const placed: DOMRect[] = [];
    const hits = (b: DOMRect) => b.top < 4 || b.left < 4 || b.right > width - 4 || placed.some((o) => b.left < o.right + 6 && b.right > o.left - 6 && b.top < o.bottom + 4 && b.bottom > o.top - 4);
    for (const l of [...islandLabels].sort((a, b) => islands[b.n].rows.length - islands[a.n].rows.length)) {
      const isl = islands[l.n];
      const w = l.el.offsetWidth;
      const h = l.el.offsetHeight;
      v.copy(l.p);
      v.y = islandY(l.n, clock) + 1.5;
      v.project(camera);
      const tx = ((v.x + 1) / 2) * width;
      const ty = ((1 - v.y) / 2) * height;
      v.set(isl.x - 0.6, islandY(l.n, clock) - 0.4, isl.z + isl.d / 2);
      v.project(camera);
      const bx = ((v.x + 1) / 2) * width;
      const by = ((1 - v.y) / 2) * height;
      const spots = [
        [tx - w / 2, ty - h - 14],
        [bx - w / 2, by + 10],
        [tx - w * 0.15, ty - h - 14],
        [tx - w * 0.85, ty - h - 14],
        [tx - w / 2, ty - 2 * h - 22],
      ];
      const k = (width < 600 ? spots.slice(0, 1) : spots).findIndex(([x, y]) => !hits(new DOMRect(x, y, w, h)));
      l.el.style.opacity = k < 0 ? "0" : "1";
      if (k < 0) continue;
      const [x, y] = spots[k];
      placed.push(new DOMRect(x, y, w, h));
      l.el.classList.toggle("fw-below", k === 1);
      l.el.style.setProperty("--sx", `${Math.max(10, Math.min(w - 10, (k === 1 ? bx : tx) - x))}px`);
      l.el.style.setProperty("--sh", `${k === 4 ? h + 22 : 14}px`);
      l.el.style.transform = `translate(${x}px, ${y}px)`;
    }
  };
  requestAnimationFrame(frame);
}
