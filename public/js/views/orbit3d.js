/**
 * V1 3D 궤도 뷰 (Three.js).
 * 좌표: 황도 좌표 (x = 춘분점, y, z = 황도 북극) → Three (x, z, −y).
 * 행성 위치·자전각·자전축은 모두 /physics 엔진 출력이다. 과장은 "r − a" 만 k배 해서 그린다.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { siderealAngle } from '../../physics/rotation.js';
import { dayLabel } from '../state.js';

const R = 10;                                  // 궤도 반지름 a 의 화면 크기
const V = (x, y, z = 0) => new THREE.Vector3(x, z, -y);
const D2R = Math.PI / 180;

function textSprite(text, color = '#e6ebf5', size = 0.55) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 48;
  g.font = `600 ${fs}px system-ui, "Malgun Gothic", sans-serif`;
  c.width = Math.ceil(g.measureText(text).width) + 24; c.height = fs + 20;
  g.font = `600 ${fs}px system-ui, "Malgun Gothic", sans-serif`;
  g.fillStyle = 'rgba(6,10,23,.55)'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 12, c.height / 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  // sizeAttenuation=false → 확대/축소와 무관하게 화면에서 같은 크기
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  const hgt = size * 0.034;
  s.scale.set((hgt * c.width) / c.height, hgt, 1); s.renderOrder = 10;
  return s;
}

function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner); gr.addColorStop(0.25, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** 행성 표면 텍스처 (절차적). u = 0.5 + 경도/360 */
function planetTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  let seed = kind === 'mars' ? 7 : 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ocean = g.createLinearGradient(0, 0, 0, 512);
  if (kind === 'mars') { ocean.addColorStop(0, '#e9d9c8'); ocean.addColorStop(0.1, '#b8603a'); ocean.addColorStop(0.9, '#a4512f'); ocean.addColorStop(1, '#eadbcc'); }
  else { ocean.addColorStop(0, '#e8f2ff'); ocean.addColorStop(0.08, '#1d4f9a'); ocean.addColorStop(0.5, '#1a5fb4'); ocean.addColorStop(0.92, '#1d4f9a'); ocean.addColorStop(1, '#eef5ff'); }
  g.fillStyle = ocean; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 1024, y = 80 + rnd() * 350, r = 20 + rnd() * 70;
    g.fillStyle = kind === 'mars' ? `rgba(90,40,25,${0.25 + rnd() * 0.3})` : `rgba(${60 + rnd() * 50},${130 + rnd() * 50},${60 + rnd() * 30},0.9)`;
    g.beginPath(); g.ellipse(x, y, r * (1 + rnd()), r, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2;               // 적도
  g.beginPath(); g.moveTo(0, 256); g.lineTo(1024, 256); g.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function line(points, color, opts = {}) {
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = opts.dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.35, gapSize: 0.3, transparent: true, opacity: opts.opacity ?? 1 })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity: opts.opacity ?? 1, vertexColors: !!opts.vertexColors });
  const l = new THREE.Line(geo, mat);
  if (opts.dashed) l.computeLineDistances();
  return l;
}
function disposeGroup(g) {
  g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  g.clear();
}

/** rightInset(): 오른쪽을 가리는 패널 폭 [px]. 장면 중심을 보이는 영역 가운데로 옮긴다. */
export function createOrbit3D(container, { rightInset = () => 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060a17');
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 1.5; controls.maxDistance = 120;
  const resetCamera = () => { camera.position.set(6, 15, 25); controls.target.set(0, 0, 0); controls.update(); };
  resetCamera();

  // 별
  const sp = new Float32Array(2400 * 3);
  for (let i = 0; i < 2400; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = 400, s = Math.sqrt(1 - u * u);
    sp.set([r * s * Math.cos(t), r * u, r * s * Math.sin(t)], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false, transparent: true, opacity: 0.7 })));

  // 태양 + 빛
  scene.add(new THREE.AmbientLight(0xffffff, 0.08));
  const sunLight = new THREE.PointLight(0xffffff, 3.2, 0, 0); scene.add(sunLight);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a })));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,250,220,1)', 'rgba(255,170,40,.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(4.2, 4.2, 1); scene.add(glow);

  // 황도면
  const plane = new THREE.Mesh(new THREE.CircleGeometry(R * 1.45, 96),
    new THREE.MeshBasicMaterial({ color: 0x3a5aa0, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2; scene.add(plane);
  const grid = new THREE.PolarGridHelper(R * 1.45, 12, 6, 96, 0x2a3a66, 0x1b2648);
  grid.material.transparent = true; grid.material.opacity = 0.45; scene.add(grid);
  const eqArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), R * 1.55, 0x8899cc, 0.5, 0.25);
  scene.add(eqArrow);
  const eqLbl = textSprite('♈ 춘분점 방향', '#aab6d8', 0.5); eqLbl.position.set(R * 1.55, 0.5, 0); scene.add(eqLbl);
  const eclLbl = textSprite('황도면 (공전 궤도면)', '#7d8fc0', 0.45); eclLbl.position.set(-R * 1.1, 0.1, R * 0.95); scene.add(eclLbl);

  // 궤도 관련 (res 가 바뀔 때 다시 만든다)
  const orbitGroup = new THREE.Group(); scene.add(orbitGroup);
  const trail = new THREE.Group(); scene.add(trail);

  // 지구: earthGroup(위치) → tilt(자전축 ε) → spin(항성시 θ)
  const earthGroup = new THREE.Group(); scene.add(earthGroup);
  const tilt = new THREE.Group(); earthGroup.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const PR = 0.6;
  const tex = { earth: planetTexture('earth'), mars: planetTexture('mars') };
  const planetMat = new THREE.MeshStandardMaterial({ map: tex.earth, roughness: 0.85, metalness: 0 });
  spin.add(new THREE.Mesh(new THREE.SphereGeometry(PR, 64, 40), planetMat));
  const obsDot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
  spin.add(obsDot);
  tilt.add(line([new THREE.Vector3(0, -PR * 1.9, 0), new THREE.Vector3(0, PR * 1.9, 0)], 0xffffff));
  const nLbl = textSprite('N', '#ffffff', 0.35); nLbl.position.set(0, PR * 2.15, 0); tilt.add(nLbl);
  const eqRing = new THREE.Mesh(new THREE.RingGeometry(PR * 1.35, PR * 1.42, 64),
    new THREE.MeshBasicMaterial({ color: 0x5fd39a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
  eqRing.rotation.x = -Math.PI / 2; tilt.add(eqRing);
  const eqDisk = new THREE.Mesh(new THREE.CircleGeometry(PR * 1.42, 64),
    new THREE.MeshBasicMaterial({ color: 0x5fd39a, side: THREE.DoubleSide, transparent: true, opacity: 0.12, depthWrite: false }));
  eqDisk.rotation.x = -Math.PI / 2; tilt.add(eqDisk);
  const eclRing = new THREE.Mesh(new THREE.RingGeometry(PR * 1.55, PR * 1.6, 64),
    new THREE.MeshBasicMaterial({ color: 0x8aa0d8, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }));
  eclRing.rotation.x = -Math.PI / 2; earthGroup.add(eclRing);
  const earthLbl = textSprite('지구', '#5ab0ff', 0.6); scene.add(earthLbl);

  const meanEarth = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 20), new THREE.MeshStandardMaterial({ color: 0x9aa4b8, roughness: 1 }));
  scene.add(meanEarth);
  const meanLbl = textSprite('평균 지구', '#9aa4b8', 0.55); scene.add(meanLbl);
  const sunEarth = line([V(0, 0), V(1, 0)], 0xffc94a, { opacity: 0.6 }); scene.add(sunEarth);
  const sunMean = line([V(0, 0), V(1, 0)], 0x9aa4b8, { dashed: true, opacity: 0.7 }); scene.add(sunMean);
  const vArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 2, 0x7ee0a8, 0.4, 0.22); scene.add(vArrow);

  let last = {}, prevEarth = new THREE.Vector3();

  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    const inset = Math.min(w * 0.45, rightInset());
    if (inset > 0) camera.setViewOffset(w, h, inset / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(container); resize();

  function rebuild(res, st, ref, k, S, vis) {
    disposeGroup(orbitGroup);
    const N = res.N, el = res.model.el;
    // 실제 궤도: 근일점 쪽(빠른 구간)일수록 밝게
    const pts = [], cols = [];
    for (let i = 0; i <= N; i++) {
      const q = i % N, [x, y] = vis(res.x[q], res.y[q]); pts.push(V(x * S, y * S));
      const b = Math.min(1, 0.45 + (el.a / res.dist[q] - 1) * 6 + 0.25);
      cols.push(0.35 * b, 0.69 * b, 1.0 * b);
    }
    const ol = line(pts, 0xffffff, { vertexColors: true });
    ol.geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    orbitGroup.add(ol);
    // 12 부채꼴 (같은 시간 → 같은 면적)
    for (let j = 0; j < 12; j += 2) {
      const a0 = Math.round((j * N) / 12), b0 = Math.round(((j + 1) * N) / 12), verts = [];
      for (let i = a0; i < b0; i++) {
        const i2 = Math.min(i + 1, N - 1);
        const [x1, y1] = vis(res.x[i], res.y[i]), [x2, y2] = vis(res.x[i2], res.y[i2]);
        verts.push(0, 0, 0, x1 * S, 0, -y1 * S, x2 * S, 0, -y2 * S);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      orbitGroup.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })));
    }
    // 평균 지구 원궤도
    const mc = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; mc.push(V(Math.cos(a) * R, Math.sin(a) * R)); }
    orbitGroup.add(line(mc, 0x9aa4b8, { dashed: true, opacity: 0.6 }));
    // 실제 지구 궤도 (비교)
    if (st.refOrbit && ref && Math.abs(ref.model.el.a - el.a) < 0.01 && res !== ref) {
      const rp = []; for (let i = 0; i <= ref.N; i++) { const q = i % ref.N, [x, y] = vis(ref.x[q], ref.y[q]); rp.push(V(x * S, y * S)); }
      orbitGroup.add(line(rp, 0xffffff, { dashed: true, opacity: 0.45 }));
    }
    // 근일점·원일점
    if (el.e > 1e-4) {
      const cv = Math.cos(el.varpi), sv = Math.sin(el.varpi), rp = el.a * (1 - el.e), ra = el.a * (1 + el.e);
      const [px, py] = vis(rp * cv, rp * sv), [qx, qy] = vis(-ra * cv, -ra * sv);
      orbitGroup.add(line([V(px * S, py * S), V(qx * S, qy * S)], 0xe6ebf5, { opacity: 0.35 }));
      for (const [x, y, t, c] of [[px, py, `근일점 ${rp.toFixed(4)} AU`, '#ffffff'], [qx, qy, `원일점 ${ra.toFixed(4)} AU`, '#9aa4b8']]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: c }));
        m.position.copy(V(x * S, y * S)); orbitGroup.add(m);
        const l = textSprite(t, c, 0.7); l.position.copy(V(x * S * 0.86, y * S * 0.86, 0.5)); orbitGroup.add(l);
      }
    }
    // 계절점
    for (const [nm, lam] of [['춘분', 0], ['하지', 90], ['추분', 180], ['동지', 270]]) {
      let best = 0, bd = 9;
      for (let i = 0; i < N; i++) { const dd = Math.abs(((res.lambda[i] / D2R - lam + 540) % 360) - 180); if (dd < bd) { bd = dd; best = i; } }
      const [x, y] = vis(res.x[best], res.y[best]);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0x5fd39a }));
      m.position.copy(V(x * S, y * S)); orbitGroup.add(m);
      const l = textSprite(st.base.calendar ? `${nm} ${dayLabel(best)}` : `${nm} Sol ${best}`, '#5fd39a', 0.75);
      l.position.copy(V(x * S * 1.12, y * S * 1.12, 0.35)); orbitGroup.add(l);
    }
  }

  /** 매 프레임: 위치 갱신 */
  function update(res, cur, st, ref) {
    const m = res.model, el = m.el, o = cur.obsOrbit || cur.obs;
    const k = el.e > 0 ? Math.max(1, Math.min(st.orbitExag, 0.6 / el.e)) : st.orbitExag;
    const S = R / el.a;
    const vis = (x, y) => { const r = Math.hypot(x, y), s = (el.a + k * (r - el.a)) / r; return [x * s, y * s]; };
    const key = [k, st.refOrbit, st.planet].join();
    if (last.res !== res || last.key !== key) { rebuild(res, st, ref, k, S, vis); last = { res, key }; }

    const [ex, ey] = vis(o.x, o.y), E = V(ex * S, ey * S);
    earthGroup.position.copy(E);
    tilt.rotation.set(m.eps, 0, 0);                       // 자전축 (0, −sinε, cosε)_황도 = 회전 x 축 ε
    spin.rotation.y = siderealAngle(m, cur.tOrbit);       // 항성시 θ(t) = θ0 + ωt
    const lat = st.city.lat * D2R, lon = st.city.lon * D2R;
    obsDot.position.set(Math.cos(lat) * Math.cos(lon) * PR, Math.sin(lat) * PR, -Math.cos(lat) * Math.sin(lon) * PR);
    planetMat.map = st.planet === 'mars' ? tex.mars : tex.earth;
    earthLbl.position.copy(E).add(new THREE.Vector3(0, 1.75, 0));

    const ma = o.raMean + Math.PI, M = V(Math.cos(ma) * R, Math.sin(ma) * R);
    meanEarth.position.copy(M); meanLbl.position.copy(M).add(new THREE.Vector3(0, 0.75, 0));
    sunEarth.geometry.setFromPoints([new THREE.Vector3(), E]);
    sunMean.geometry.setFromPoints([new THREE.Vector3(), M]); sunMean.computeLineDistances();

    // 속도 벡터 (궤도 샘플 차분)
    const [ax, ay] = vis(...m.orbit.sample(cur.tOrbit - 0.5)), [bx, by] = vis(...m.orbit.sample(cur.tOrbit + 0.5));
    const dir = V(bx - ax, by - ay).normalize();
    vArrow.position.copy(E); vArrow.setDirection(dir); vArrow.setLength(1.2 + 2.5 * (el.a / o.r) ** 2, 0.4, 0.22);

    // 지나온 궤적 (40일)
    disposeGroup(trail);
    const d = Math.floor(cur.day), tp = [], tc = [];
    for (let i = 40; i >= 0; i--) {
      const [x, y] = vis(...m.orbit.sample(cur.tOrbit - i * m.D)); tp.push(V(x * S, y * S));
      const a = 1 - i / 40; tc.push(a, a, a);
    }
    const tl = line(tp, 0xffffff, { vertexColors: true });
    tl.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); trail.add(tl);

    if (st.follow) {
      const delta = E.clone().sub(prevEarth);
      camera.position.add(delta); controls.target.add(delta);
    }
    prevEarth.copy(E);
    return d;
  }

  return {
    update,
    render() { controls.update(); renderer.render(scene, camera); },
    resetCamera,
    focusEarth() { controls.target.copy(prevEarth); camera.position.copy(prevEarth).add(new THREE.Vector3(2.5, 2, 4)); controls.update(); },
    resize,
  };
}
