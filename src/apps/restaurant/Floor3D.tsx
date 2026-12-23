import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { DiningTable, TableLayout } from './server';
import type { FloorPlan } from './floorPlan';
import { chairSpots } from './floorPlan';
import { TState, STATE_COLOR, shortLabel } from './floorLogic';

/**
 * The same floor in 3D: walls, zones, fixtures and every table and chair, coloured by state.
 * Loaded only when someone taps "3D", so the everyday app stays light. The view is fixed.
 */
export default function Floor3D({ plan, positions, tables, states, onOpen }: {
  plan: FloorPlan; positions: Record<string, TableLayout>; tables: DiningTable[]; states: Record<string, TState>; onOpen: (t: DiningTable) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const open = useRef(onOpen); open.current = onOpen;

  useEffect(() => {
    const el = box.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F3EEE7');
    const cx = plan.width / 2, cz = plan.height / 2;
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    const reach = Math.max(plan.width, plan.height);
    camera.position.set(cx + reach * 0.2, reach * 0.95, cz + reach * 0.95);
    // The camera is fixed: no turning, zooming or panning. It sits as close as it can while the whole room stays in view,
    // so the room fills the screen on a phone as well as on an iPad or a computer.
    const dir = new THREE.Vector3(reach * 0.2, reach * 0.95, reach * 0.95).normalize();
    const aim = new THREE.Vector3(cx, 0.3, cz);
    const corners = [0, 1.1].flatMap((y) => [[0, 0], [plan.width, 0], [0, plan.height], [plan.width, plan.height]].map(([x, z]) => new THREE.Vector3(x, y, z)));
    const fitCamera = () => {
      let dist = reach * 1.6;
      for (let i = 0; i < 8; i++) {
        camera.position.copy(aim).addScaledVector(dir, dist);
        camera.lookAt(aim); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
        let m = 0; corners.forEach((c) => { const p = c.clone().project(camera); m = Math.max(m, Math.abs(p.x), Math.abs(p.y)); });
        dist *= m / 0.92;
      }
    };

    scene.add(new THREE.HemisphereLight('#ffffff', '#d8cfc2', 1.9));
    const sun = new THREE.DirectionalLight('#fff6ea', 1.6);
    sun.position.set(cx - reach * 0.4, reach, cz - reach * 0.2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: reach * 4 });
    sun.target.position.set(cx, 0, cz); scene.add(sun, sun.target);

    const mat = (c: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene) => {
      const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };

    // floor and zones
    const floor = add(new THREE.PlaneGeometry(plan.width, plan.height), mat('#EFE6D8'), cx, 0, cz);
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    plan.zones.forEach((z) => {
      const p = add(new THREE.PlaneGeometry(z.w, z.h), mat(z.color, { transparent: true, opacity: 0.12 }), z.x + z.w / 2, 0.005, z.y + z.h / 2);
      p.rotation.x = -Math.PI / 2; p.castShadow = false;
    });

    // walls
    const wallH = 1.1; // cut-away walls: low enough to see every table from any angle
    plan.walls.forEach((w) => {
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1); if (len < 0.01) return;
      const glass = w.kind === 'glass';
      const m = glass ? mat('#9CC9DD', { transparent: true, opacity: 0.35, roughness: 0.1 }) : mat('#F7F2EA');
      const hh = glass ? 0.9 : wallH;
      const mesh = add(new THREE.BoxGeometry(len + (glass ? 0 : 0.06), hh, glass ? 0.03 : 0.06), m, (w.x1 + w.x2) / 2, hh / 2, (w.y1 + w.y2) / 2);
      mesh.rotation.y = -Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
    });

    // fixtures
    plan.fixtures.forEach((f) => {
      if (f.kind === 'door') return;
      if (f.kind === 'plant') {
        add(new THREE.CylinderGeometry(0.18, 0.14, 0.4, 16), mat('#B9744F'), f.x, 0.2, f.y);
        add(new THREE.SphereGeometry(Math.max(f.w, f.h) / 2, 16, 12), mat('#6E9E6F'), f.x, 0.75, f.y);
        return;
      }
      const h = f.kind === 'pillar' ? wallH : f.kind === 'bar' ? 1.05 : 0.9;
      const color = f.kind === 'bar' ? '#8B5E3C' : f.kind === 'kitchen' ? '#D9D4CC' : f.kind === 'pillar' ? '#5b5b5b' : '#C9B79C';
      const m = add(new THREE.BoxGeometry(f.w, h, f.h), mat(color), f.x, h / 2, f.y);
      m.rotation.y = -((f.rot || 0) * Math.PI) / 180;
    });

    // tables and chairs
    const clickable: THREE.Object3D[] = [];
    const labelSprite = (text: string, dark: boolean) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = dark ? 'rgba(20,20,20,.82)' : 'rgba(255,255,255,.92)';
      g.beginPath(); g.roundRect(8, 16, 240, 96, 40); g.fill();
      g.fillStyle = dark ? '#fff' : '#141414'; g.font = '800 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 66);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
      const k = Math.max(0.9, reach * 0.07); s.scale.set(k, k / 2, 1); return s;
    };
    const legM = mat('#2F2A26', { roughness: 0.4, metalness: 0.3 });
    const plateM = mat('#FFFFFF', { roughness: 0.3 });
    const OCC: TState[] = ['pending', 'seated', 'cooking', 'ready', 'served', 'bill', 'calling'];
    tables.forEach((t) => {
      const l = positions[t.id]; if (!l) return;
      const s = states[t.id] || 'free';
      const free = s === 'free';
      const color = STATE_COLOR[s];
      const g = new THREE.Group(); g.position.set(l.x, 0, l.y); g.rotation.y = -((l.rot || 0) * Math.PI) / 180; scene.add(g);
      // the top: light wood when free, the state colour when in use, with a darker edge band
      const topM = mat(free ? '#E4CFAE' : color, { roughness: 0.35 });
      const edgeM = mat(free ? '#B8946A' : new THREE.Color(color).multiplyScalar(0.72).getStyle(), { roughness: 0.4 });
      let top: THREE.Mesh;
      if (l.shape === 'round') {
        add(new THREE.CylinderGeometry(l.w / 2, l.w / 2, 0.035, 48), edgeM, 0, 0.735, 0, g);
        top = add(new THREE.CylinderGeometry(l.w / 2 - 0.015, l.w / 2 - 0.015, 0.012, 48), topM, 0, 0.757, 0, g);
        add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 12), legM, 0, 0.36, 0, g);
        add(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 24), legM, 0, 0.015, 0, g);
      } else {
        add(new THREE.BoxGeometry(l.w, 0.035, l.h), edgeM, 0, 0.735, 0, g);
        top = add(new THREE.BoxGeometry(l.w - 0.03, 0.012, l.h - 0.03), topM, 0, 0.757, 0, g);
        const lx = l.w / 2 - 0.07, lz = l.h / 2 - 0.07;
        [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => add(new THREE.BoxGeometry(0.045, 0.72, 0.045), legM, x, 0.36, z, g));
      }
      top.userData.table = t; clickable.push(top);
      const seatM = mat(free ? '#C7B190' : color, { roughness: 0.7 });
      const backM = mat(free ? '#8E7356' : new THREE.Color(color).multiplyScalar(0.8).getStyle(), { roughness: 0.6 });
      if (l.shape === 'booth') {
        // two upholstered benches with high backs
        [-1, 1].forEach((side) => {
          const bz = side * (l.h / 2 + 0.3);
          add(new THREE.BoxGeometry(l.w + 0.1, 0.42, 0.48), seatM, 0, 0.21, bz, g);
          add(new THREE.BoxGeometry(l.w + 0.1, 0.62, 0.12), backM, 0, 0.72, bz + side * 0.24, g);
        });
      } else {
        chairSpots(l, t.capacity).forEach((c) => {
          const ch = new THREE.Group(); ch.position.set(c.x, 0, c.y); ch.rotation.y = -c.a - Math.PI / 2; g.add(ch);
          add(new THREE.BoxGeometry(0.42, 0.045, 0.4), seatM, 0, 0.46, 0, ch);
          add(new THREE.BoxGeometry(0.42, 0.4, 0.04), backM, 0, 0.68, 0.19, ch);
          [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 6), legM, x, 0.225, z, ch));
        });
      }
      // place settings while guests are there
      if (OCC.includes(s)) chairSpots(l, t.capacity).forEach((c) => {
        const k = l.shape === 'round' ? Math.max(0, (l.w / 2 - 0.16)) / Math.max(0.01, Math.hypot(c.x, c.y)) : 1;
        const px = l.shape === 'round' ? c.x * k : Math.max(-l.w / 2 + 0.14, Math.min(l.w / 2 - 0.14, c.x));
        const pz = l.shape === 'round' ? c.y * k : Math.max(-l.h / 2 + 0.14, Math.min(l.h / 2 - 0.14, c.y));
        add(new THREE.CylinderGeometry(0.11, 0.09, 0.012, 24), plateM, px, 0.77, pz, g);
      });
      const tag = labelSprite(shortLabel(t.label), !free); tag.position.set(l.x, 1.35, l.y); scene.add(tag);
    });

    // tap a table to open it
    const ray = new THREE.Raycaster(); const v = new THREE.Vector2();
    let down = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; // that was a drag
      const r = renderer.domElement.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      const hit = ray.intersectObjects(clickable)[0];
      if (hit) open.current(hit.object.userData.table);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; fitCamera(); };
    const ro = new ResizeObserver(size); ro.observe(el); size();
    let raf = 0;
    const loop = () => { renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
    loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown); renderer.domElement.removeEventListener('pointerup', onUp);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mm = m.material as THREE.Material | undefined; mm?.dispose?.(); });
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, [plan, positions, tables, states]);

  return <div ref={box} className="w-full h-full rounded-[20px] overflow-hidden" role="img" aria-label="3D view of the floor. Tap a table to open it." />;
}
