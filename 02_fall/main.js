(() => {
  const canvas = document.querySelector('.scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 연도별 배경: 하늘에서 땅속으로
  const SKY = [[2026, '#6fbdf7'], [2025, '#f59a85'], [2024, '#dfa53a'], [2023, '#4a8f74'], [2022, '#2b5474'], [2021, '#141d33']];
  const STEP = 15, GAP = 26;
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY[0][1]);
  scene.fog = new THREE.Fog(SKY[0][1], 20, 78);
  const camera = new THREE.PerspectiveCamera(58, 1, .1, 200);
  camera.up.set(0, 0, -1);
  scene.environment = Clay.env(renderer);
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.9);
  sun.position.set(-4, 10, 5);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xd8c8ff, 1.1));
  const girl = window.Girl(scene);

  // 속도선
  const LINES = 130, lines = Array.from({ length: LINES }, () => ({ a: rnd() * 6.28, r: 4 + rnd() * 12, y: rnd() * 60 }));
  const streak = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, fog: false }));
  streak.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINES * 6), 3));
  streak.frustumCulled = false;
  scene.add(streak);

  // 휘는 종이
  const wind = { value: 0 }, time = { value: 0 };
  function paper(opt) {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, ...opt });
    const phase = { value: rnd() * 10 }, flat = { value: 0 };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uWind: wind, uTime: time, uPhase: phase, uFlat: flat });
      s.vertexShader = 'uniform float uWind,uTime,uPhase,uFlat;varying float vBend;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float a = position.x * 2.6 + uTime * 1.4 + uPhase;
        float amp = (.05 + uWind * .16) * (1. - uFlat);
        transformed.z += (sin(a) + sin(position.y * 3.4 + uTime + uPhase) * .6) * amp;
        vBend = cos(a) * amp * 2.2;`);
      s.fragmentShader = 'varying float vBend;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(.94); diffuseColor.rgb *= 1. + vBend;');
    };
    mat.userData = { flat };
    return mat;
  }

  const wide = new THREE.PlaneGeometry(1, .5, 24, 12), slip = new THREE.PlaneGeometry(1, .16, 16, 2);
  const loader = new THREE.TextureLoader();
  const things = [], digits = [];

  // 이름만 있는 작업은 종이쪽지
  function nameTag(p) {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 102;
    const g = c.getContext('2d');
    g.fillStyle = p.open ? '#fff' : '#aab4c6';
    g.fillRect(0, 0, 640, 102);
    g.fillStyle = '#1b2130';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 46;
    do { g.font = `700 ${size}px "Gothic A1", sans-serif`; size -= 2; } while (g.measureText(p.name).width > 590);
    g.fillText(p.name, 320, 54);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function digit(y) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '430px "Black Han Sans", sans-serif';
    g.fillText(y, 512, 280);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // 화면 종이: 다가오면 작은 이미지, 가까우면 큰 이미지
  function skin(m, step) {
    const d = m.userData;
    if (d.step >= step) return;
    d.step = step;
    loader.load(`../common/shot/${step === 1 ? 's/' : ''}${d.p.img}.jpg`, (t) => {
      const old = m.material.map;
      if (d.done > step) return;
      d.done = step;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      m.material.map = t;
      if (old) old.dispose();
      else m.material.needsUpdate = true;
    });
  }

  function shot(p, s, x, y, z, land) {
    const m = new THREE.Mesh(wide, paper({}));
    const tilt = land ? 0 : .5;
    m.scale.set(s, s, s * .5);
    m.position.set(x, y, z);
    m.userData = { p, land, pic: true, step: 0, done: 0, base: m.position.clone(), rx: -Math.PI / 2 + (rnd() - .5) * tilt, ry: (rnd() - .5) * tilt, rz: (rnd() - .5) * (land ? 1.6 : .5), k: 0, spin: rnd() * 6 };
    m.userData.size = m.scale.clone();
    m.material.userData.flat.value = land ? 1 : 0;
    scene.add(m);
    things.push(m);
  }

  let floorY = 0;
  function build() {
    const shots = window.PROJECTS.filter((p) => p.img && p.year).sort((a, b) => b.date.localeCompare(a.date));
    const tags = window.PROJECTS.filter((p) => !p.img);
    const old = window.PROJECTS.filter((p) => p.img && !p.year);
    const pile = old.filter((p, i) => i % 4 === 3), rain = old.filter((p, i) => i % 4 !== 3);
    const perYear = SKY.map(([y]) => shots.filter((p) => p.date.startsWith(y)));
    perYear[4] = rain.slice(0, rain.length / 2);
    perYear[5] = rain.slice(rain.length / 2);
    const range = [];
    let y = -10;

    SKY.forEach(([year], i) => {
      const top = y;
      const first = i === 0;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: digit(year), transparent: true, depthWrite: false }));
      d.rotation.x = -Math.PI / 2;
      d.position.set(0, y - 5, 0);
      if (!first) { scene.add(d); digits.push(d); y -= GAP * .8; }
      perYear[i].forEach((p, k) => {
        const a = things.length * 2.4, r = (first && k < 5 ? 8.4 : 6.8) + rnd() * 1.6;
        shot(p, i > 3 ? 7 : 8.4, Math.cos(a) * r * 1.35, y, Math.sin(a) * r * .8);
        y -= i > 3 ? STEP * .36 : STEP * .62;
      });
      range.push([year, top, y]);
      y -= 6;
    });
    floorY = y - 8;

    // 바닥에 쌓인 화면
    pile.forEach((p, i) => {
      const a = (i + rnd() * .5) / pile.length * Math.PI * 2, r = 8.6 + (i % 3) * 2.1;
      shot(p, 5.4, Math.cos(a) * r * 1.3, floorY + .1 + (i * 3 + 1) * .012, Math.sin(a) * r * .8, true);
    });

    // 이름 종이: 일부는 떠 있고 나머지는 바닥에 쌓임
    const span = { 0: [range[4][1], range[5][2]], 1: [range[2][1], range[3][2]], 2: [range[0][1], range[1][2]] };
    tags.forEach((p, i) => {
      const land = p.year === 0 && i % 5 > 1;
      const m = new THREE.Mesh(slip, paper({ map: nameTag(p) }));
      const a = rnd() * Math.PI * 2, r = land ? 6.6 + Math.sqrt(rnd()) * 8 : 5 + rnd() * 6, s = land ? 5 : 4.4;
      const [t, b] = span[p.year];
      m.scale.set(s, s, s * .35);
      m.position.set(Math.cos(a) * r * 1.4, land ? floorY + .1 + i * .012 : t + (b - t) * rnd() - 6, Math.sin(a) * r * .85);
      m.userData = { p, land, base: m.position.clone(), rx: -Math.PI / 2 + (land ? 0 : (rnd() - .5) * 1.1), ry: land ? 0 : (rnd() - .5) * .9, rz: (rnd() - .5) * (land ? 2.4 : 1.2), k: 0, spin: rnd() * 6 };
      m.userData.size = m.scale.clone();
      if (land) m.material.userData.flat.value = .97;
      scene.add(m);
      things.push(m);
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 48), new THREE.MeshBasicMaterial({ color: 0x24304d }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = floorY;
    scene.add(ground);
    document.querySelector('.depth').style.height = `${Math.round(-floorY * 1.9)}vh`;
    return range;
  }

  let range = [], cam = 0, speed = 0, over = null, land = 0, hit = 9;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const intro = document.querySelector('.intro'), outro = document.querySelector('.outro'), label = document.querySelector('.year');
  const total = () => document.documentElement.scrollHeight - innerHeight;
  const goal = () => 6 + (floorY + 15 - 6) * (scrollY / total());
  const clamp = (v) => Math.min(1, Math.max(0, v));

  function size() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 82 : 58;
    camera.updateProjectionMatrix();
  }

  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const near = new THREE.Vector3();
  // 캐릭터에 가린 종이는 고르지 않는다
  const covered = (far) => !!ray.ray.intersectSphere(girl.zone, near) && near.distanceTo(ray.ray.origin) < far;
  const pick = (e) => {
    pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(pt, camera);
    const h = ray.intersectObjects(things)[0];
    return h && !covered(h.distance) && h.object.visible && h.distance < 60 ? h.object : null;
  };
  const hoverTo = (m) => {
    if (m === over) return;
    if (over) gsap.to(over.userData, { k: 0, duration: .6, ease: 'power2.out' });
    if (m) gsap.to(m.userData, { k: 1, duration: .5, ease: 'power3.out' });
    over = m;
    canvas.classList.toggle('point', !!m);
  };
  addEventListener('scroll', () => { hoverTo(null); Tip.hide(); }, { passive: true });
  addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / innerWidth - .5;
    mouse.y = e.clientY / innerHeight - .5;
    const m = e.target === canvas ? pick(e) : null;
    hoverTo(m);
    if (m) Tip.show(e.clientX, e.clientY, m.userData.p.name, `${m.userData.p.date}, ${m.userData.p.open ? '열려 있음' : '문 닫음'}`);
    else Tip.hide();
  });
  canvas.addEventListener('click', (e) => {
    const m = (e.pointerType !== 'touch' && over) || pick(e);
    if (!m) return;
    const v = [[-.5, 0], [.5, 0]].map(([x, y]) => m.localToWorld(new THREE.Vector3(x, y, 0)).project(camera)).map((q) => ({ x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }));
    Viewer.open(m.userData.p, { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2, w: Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y), rz: Math.atan2(v[1].y - v[0].y, v[1].x - v[0].x) * 180 / Math.PI });
    tap.done();
  });
  document.querySelector('.up').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

  // 안내: 멈춰 있을 때 가까운 종이 하나를 짚는다
  window.Cue('스크롤해서 뛰어내리기');
  const tap = window.Tap('종이를 눌러 보세요'), at = new THREE.Vector3();
  let best = null;
  const clear = (m) => [[0, 0], [-.45, .2], [.45, .2], [-.45, -.2], [.45, -.2]].every(([x, y]) => {
    m.localToWorld(at.set(x, y, 0)).project(camera);
    ray.setFromCamera(pt.set(at.x, at.y), camera);
    const h = ray.intersectObjects(things.filter((o) => o.visible))[0];
    return h?.object === m && !covered(h.distance);
  });
  function point() {
    if (speed > 1.5 || cam > 0 || cam < floorY + 24) best = null;
    else if (!best && speed < .3) {
      let min = 1;
      things.forEach((m) => {
        const far = cam - m.position.y;
        if (!m.visible || !m.userData.pic || far < 9 || far > 40) return;
        at.copy(m.position).project(camera);
        const d = Math.hypot(at.x, at.y) + far * .01;
        if (d < min && clear(m)) { min = d; best = m; }
      });
    }
    tap(over ? null : best, camera);
  }

  const c1 = new THREE.Color(), c2 = new THREE.Color();
  function paint() {
    const look = cam - 16;
    let i = range.findIndex(([, , b]) => look > b);
    if (i < 0) i = range.length - 1;
    const [year, t, b] = range[i], k = clamp((t - look) / (t - b));
    c1.set(SKY[i][1]);
    if (i < SKY.length - 1) c1.lerp(c2.set(SKY[i + 1][1]), THREE.MathUtils.smoothstep(k, .72, 1));
    scene.background.copy(c1);
    scene.fog.color.copy(c1);
    const n = window.PROJECTS.filter((p) => p.date.startsWith(year)).length;
    label.firstChild.textContent = year;
    label.lastChild.textContent = i > 3 ? '2021–2022년 사이트 120개' : n ? `총 ${n}개` : '';
    const end = clamp((floorY + 24 - cam) / 8);
    label.style.opacity = clamp((2 - cam) / 6) * (1 - end);
    intro.style.opacity = clamp((cam + 1) / 6);
    outro.style.opacity = end;
    outro.querySelector('.up').style.pointerEvents = end > .8 ? 'auto' : 'none';
    outro.style.visibility = end > .01 ? 'visible' : 'hidden';
  }

  let prev = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
    const old = cam;
    cam += (goal() - cam) * (still ? 1 : 1 - Math.exp(-dt * 4.5));
    speed += ((dt ? Math.abs(cam - old) / dt : 0) - speed) * (1 - Math.exp(-dt * 6.3));
    wind.value = still ? 0 : Math.min(1.6, speed / 30);
    if (!still) time.value += dt * (1 + wind.value * 3);
    const soft = 1 - Math.exp(-dt * 3);
    mouse.sx += (mouse.x - mouse.sx) * soft;
    mouse.sy += (mouse.y - mouse.sy) * soft;

    // 바닥에 닿는 순간 종이가 튀어 오른다
    if (!still && old > floorY + 17.5 && cam <= floorY + 17.5) hit = 0;
    hit += dt;
    land = THREE.MathUtils.smoothstep(-cam, -floorY - 60, -floorY - 34);
    camera.up.set(0, 0, -1);
    camera.position.set(mouse.sx * 3.4, cam, mouse.sy * 2.4);
    camera.lookAt(mouse.sx * -2, cam - 20, mouse.sy * -2);
    camera.rotateZ(still ? 0 : Math.sin(cam * .02) * .16);
    const tall = camera.aspect < 1;
    camera.setViewOffset(innerWidth, innerHeight, tall ? 0 : -innerWidth * .2 * land, tall ? -innerHeight * .15 * land : 0, innerWidth, innerHeight);
    girl.update({ cam, floor: floorY, land, t: time.value, wind: wind.value, mouse, camera });
    camera.updateMatrixWorld();
    const pos = streak.geometry.attributes.position;
    streak.material.opacity = still ? 0 : Math.min(.5, speed / 60) * (1 - land);
    streak.visible = streak.material.opacity > .01;
    if (streak.visible) lines.forEach((l, i) => {
      const y = cam - (((l.y - cam) % 60) + 60) % 60, x = Math.cos(l.a) * l.r, z = Math.sin(l.a) * l.r;
      pos.setXYZ(i * 2, x, y, z);
      pos.setXYZ(i * 2 + 1, x, y + speed * .07, z);
      pos.needsUpdate = true;
    });
    things.forEach((m) => {
      const d = m.userData, far = cam - m.position.y;
      const seen = far > -2 - land * 14 && far < 82;
      if (d.pic) {
        if (far > -2 && far < 120) skin(m, 1);
        if (seen && far < 34 && speed < 40) skin(m, 2);
        if (!seen && m.visible && m.material.map) m.material.map.dispose();
      }
      m.visible = seen && (!d.pic || !!m.material.map);
      if (!m.visible) return;
      const sway = d.land || still ? 0 : Math.sin(time.value * .5 + d.spin) * .12, j = 1 - d.k;
      m.rotation.set(-Math.PI / 2 + (d.land ? 0 : land * 1.15) + (d.rx + Math.PI / 2 + sway) * j, (d.ry + sway * .6) * j, d.rz);
      m.position.copy(d.base);
      if (d.land) {
        const k = Math.min(1, hit / (1 + d.spin * .1));
        m.position.x *= 1 - land * .42;
        m.position.z *= 1 - land * .42;
        m.position.y += Math.sin(k * Math.PI) * (.3 + d.spin * .25);
        m.rotation.x += Math.sin(k * Math.PI * 2) * .3;
      } else if (land) {
        // 옆에서 볼 때는 캐릭터 뒤로 물러난다
        m.position.x += (d.base.x * .5 + Math.sign(d.base.x) * 4) * land;
        m.position.z += (-6 - Math.abs(d.base.z) - d.base.z) * land;
      }
      m.position.y += d.k * (d.land ? .5 : 1.2);
      m.scale.copy(d.size).multiplyScalar(1 + d.k * .1);
      if (!d.land) m.material.userData.flat.value = d.k;
    });
    digits.forEach((d) => {
      const far = cam - d.position.y;
      d.visible = far > 0 && far < 80;
      d.material.opacity = clamp((far - 6) / 12);
    });
    if (range.length) paint();
    point();
    renderer.render(scene, camera);
  }

  addEventListener('resize', size);
  size();
  document.fonts.ready
    .then(() => Promise.all([document.fonts.load('40px "Black Han Sans"', '2026'), document.fonts.load('700 40px "Gothic A1"', window.PROJECTS.map((p) => p.name).join(''))]))
    .finally(() => { range = build(); cam = goal(); frame(performance.now()); });
})();
