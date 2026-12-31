(() => {
  const canvas = document.querySelector('.scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 768;
  document.querySelector('.total').textContent = window.PROJECTS.length;

  // 장면
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: mobile() });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const air = window.Sky(scene), glow = mobile() ? null : window.Glow(renderer);
  scene.environment = Clay.env(renderer);
  const camera = new THREE.PerspectiveCamera(17, 1, 1, 200);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(7, 14, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 11, top: 9, bottom: -9, near: 1, far: 50 });
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  const sky = new THREE.HemisphereLight(0xffffff, 0xffd9b8, .9);
  scene.add(sun, sky);

  const ball = new THREE.SphereGeometry(1, 32, 24);
  const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 8, 20);
  // 모서리가 둥근 원통: 축이 z
  function drum(r, h, c) {
    const pts = [new THREE.Vector2(0, -h / 2)];
    [-1, 1].forEach((side) => {
      for (let i = 0; i <= 8; i++) {
        const a = (side < 0 ? i / 8 - 1 : i / 8) * Math.PI / 2;
        pts.push(new THREE.Vector2(r - c + c * Math.cos(a), side * (h / 2 - c) + c * Math.sin(a)));
      }
    });
    pts.push(new THREE.Vector2(0, h / 2));
    return new THREE.LatheGeometry(pts, 56).rotateX(Math.PI / 2);
  }
  const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], size = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    typeof size === 'number' ? m.scale.setScalar(size) : m.scale.set(...size);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const wood = Clay.mat(0xe9a873), white = Clay.mat(0xffffff, { roughness: .45 }), dark = Clay.mat(0x2b2558, { roughness: .4 });
  const yellow = Clay.mat(0xffc93f), red = Clay.mat(0xf2594b, { roughness: .35 }), green = Clay.mat(0x5fb85a);

  // 바닥과 깔개
  const room = group(scene);
  // 뒤쪽 모서리는 위를 보게 해 경계에 어두운 점이 생기지 않는다
  const floor = Clay.box(15.8, .6, 8.6, .28, 2.6).clone(), facing = floor.attributes.normal;
  for (let i = 0; i < facing.count; i++) if (facing.getZ(i) < -.05) facing.setXYZ(i, 0, 1, 0);
  add(scene, floor, Clay.mat(0xeae3d6, { roughness: .9 }), [2.1, -.3, .2]);
  add(room, Clay.box(6.4, .12, 5.2, .06, 1.9), Clay.mat(0xffa9b8, { roughness: .9 }), [-1.4, .05, .3]);

  // 책상
  const desk = group(room, -1.4, 0, -1.2);
  add(desk, Clay.box(5.4, .24, 2.2, .11, .4), wood, [0, 1.7, 0]);
  [[-2.3, -.7], [2.3, -.7], [-2.3, .7], [2.3, .7]].forEach(([x, z]) => add(desk, pill(.11, 1.3), wood, [x, .86, z]));
  add(desk, Clay.box(1.5, .1, .5, .05, .12), white, [-.1, 1.87, .72]);
  add(desk, ball, white, [.95, 1.86, .74], [0, 0, 0], [.14, .08, .2]);
  add(desk, new THREE.CylinderGeometry(.2, .17, .4, 28), red, [1.75, 2.02, .5]);
  add(desk, new THREE.TorusGeometry(.12, .04, 12, 24), red, [1.97, 2.03, .5]);
  add(desk, new THREE.CylinderGeometry(.165, .165, .01, 28), Clay.mat(0x5a3324, { roughness: .3 }), [1.75, 2.22, .5]);

  // 키 큰 스탠드와 모니터 불빛
  const metal = Clay.mat(0x6a6494, { roughness: .45 });
  // 불빛 번짐용: 알파를 낮춰 둔 만큼 번진다
  const spread = { value: 0 };
  const shine = () => {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false });
    m.onBeforeCompile = (s) => {
      s.uniforms.uSpread = spread;
      s.fragmentShader = 'uniform float uSpread;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 1. - uSpread;');
    };
    return m;
  };
  const point = (parent, color, far, x, y, z) => {
    const l = new THREE.PointLight(color, 0, far, 1.2);
    l.position.set(x, y, z);
    parent.add(l);
    return l;
  };
  const cloth = Clay.mat(0xffc93f, { side: THREE.DoubleSide, emissive: 0xff9a2e, emissiveIntensity: 0 });
  const bulb = shine(), stand = group(room, .85, 0, -2.75);
  add(stand, new THREE.CylinderGeometry(.42, .46, .1, 36), metal, [0, .05, 0]);
  add(stand, pill(.05, 3.2), metal, [0, 1.7, 0]);
  add(stand, new THREE.CylinderGeometry(.26, .52, .56, 40, 1, true), cloth, [0, 3.55, 0]);
  add(stand, new THREE.CylinderGeometry(.26, .26, .03, 32), yellow, [0, 3.83, 0]);
  add(stand, ball, bulb, [0, 3.3, 0], [0, 0, 0], .2).castShadow = false;
  const lamp = point(room, 0xffbe72, 10, 1.1, 3.4, 1.7), screenLight = point(desk, 0xbcd4ff, 5, 0, 3, .9);

  // 우편함 옆 가로등
  const pole = group(scene, 5.1, 0, .1);
  add(pole, pill(.07, 2.5), metal, [0, 1.35, 0]);
  add(pole, Clay.box(.62, .14, .62, .06, .3), metal, [0, 3.02, 0]);
  add(pole, ball, bulb, [0, 2.76, 0], [0, 0, 0], .27).castShadow = false;
  const street = point(scene, 0xffb45a, 9, 5.3, 2.7, 1);

  // 머그컵에서 올라오는 김
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(.6, .95), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; varying vec2 vUv;
      float wisp(float x, float n) {
        float bend = sin(vUv.y * 6. - uT * 1.5 + n) * .13 * vUv.y;
        return smoothstep(.05 + vUv.y * .1, 0., abs(vUv.x - x - bend)) * (.6 + .4 * sin(vUv.y * 5. - uT * 2. + n * 2.));
      }
      void main() {
        float a = max(wisp(.42, 0.), wisp(.58, 2.4)) * smoothstep(0., .18, vUv.y) * smoothstep(1., .35, vUv.y);
        gl_FragColor = vec4(1., 1., 1., a * .75);
      }`,
  }));
  steam.position.set(1.75, 2.66, .5);
  desk.add(steam);

  // 화분: 스치면 흔들린다
  const plant = group(room, 2.75, 0, -1.9), leaves = group(plant, 0, .8, 0);
  add(plant, new THREE.CylinderGeometry(.42, .32, .8, 36), white, [0, .4, 0]);
  const buds = [[0, .5, 0, .56], [.36, .92, .1, .42], [-.36, 1, .05, .44], [.05, 1.4, 0, .38]].map(([x, y, z, s]) => add(leaves, ball, green, [x, y, z], [0, 0, 0], s));
  buds.forEach((m) => { m.userData.x = m.position.x; });
  const duck = window.Duck(.3);
  duck.root.position.set(2.05, 1.86, -.45);
  duck.root.rotation.y = -1;
  desk.add(duck.root);

  // 모니터: 고른 연도의 작업이 차례로 올라온다
  add(desk, Clay.box(1.1, .1, .7, .05, .2), white, [0, 1.87, -.45]);
  add(desk, Clay.box(.2, .9, .16, .06), white, [0, 2.2, -.55]);
  add(desk, Clay.box(3.1, .2, 1.72, .08, .16), white, [0, 3.1, -.42], [Math.PI / 2, 0, 0]);
  const shots = [0, 1, 2].map((y) => window.PROJECTS.filter((p) => p.img && p.year === y));
  const glass = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, t: { value: 0 }, uSpread: spread },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D a, b; uniform float t, uSpread; varying vec2 vUv;
      void main() {
        float y = vUv.y - t;
        gl_FragColor = vec4(y < 0. ? texture2D(b, vec2(vUv.x, y + 1.)).rgb : texture2D(a, vec2(vUv.x, y)).rgb, 1. - uSpread * .35);
        #include <colorspace_fragment>
      }`,
  });
  const screen = add(desk, new THREE.PlaneGeometry(2.9, 1.45), glass, [0, 3.1, -.315]);
  screen.castShadow = false;
  const loader = new THREE.TextureLoader();
  const at = [0, 0, 0];
  const file = (y) => `../common/shot/${shots[y][at[y] % shots[y].length].img}.jpg`;
  const load = (y, done) => loader.load(file(y), (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    done(t);
  });
  let year = 2, busy = true, wait = false, last = 0;
  load(2, (t) => { glass.uniforms.a.value = glass.uniforms.b.value = t; busy = false; last = performance.now(); });
  function next() {
    if (busy) { wait = true; return; }
    busy = true;
    wait = false;
    at[year]++;
    load(year, (t) => {
      const u = glass.uniforms;
      u.b.value = t;
      gsap.fromTo(u.t, { value: 0 }, { value: 1, duration: still ? 0 : .9, ease: 'power3.inOut', onComplete: () => {
        if (u.a.value !== t) u.a.value.dispose();
        u.a.value = t;
        u.t.value = 0;
        busy = false;
        last = performance.now();
        if (wait) next();
      } });
    });
  }

  // 해 온 일: 스크롤한 시기만 보여 주고 모니터도 그 시기 작업으로 바뀐다
  const rows = [...document.querySelectorAll('.log > li')];
  let steps = [];
  function choose(i) {
    rows.forEach((li, n) => { li.classList.toggle('on', n === i); li.classList.toggle('past', n < i); });
    steps.forEach((b, n) => { b.classList.toggle('on', n <= i); b.setAttribute('aria-pressed', n === i); });
    if (year === 2 - i) return;
    year = 2 - i;
    next();
  }

  // 의자에 앉은 사람
  const { root: me, head, arms, mood } = window.Me();
  room.add(me);

  // 우편함
  const box = group(scene, 7.2, 0, 1.5);
  box.rotation.y = -.55;
  add(box, Clay.box(.34, 1.9, .34, .1), wood, [0, .9, 0]);
  add(box, drum(.7, 2, .24), red, [0, 2.2, 0]);
  add(box, drum(.55, .1, .04), dark, [0, 2.2, .97]);
  const door = group(box, 0, 1.6, 1.05);
  add(door, drum(.6, .14, .06), red, [0, .6, 0]);
  add(door, ball, yellow, [0, .98, .1], [0, 0, 0], .075);
  const flag = group(box, .82, 2.2, -.2);
  add(flag, Clay.box(.1, .95, .14, .04), yellow, [0, .42, 0]);
  add(flag, Clay.box(.1, .36, .5, .04), yellow, [0, .76, .2]);
  const letter = group(box, 0, 2.2, 0);
  add(letter, Clay.box(.86, .06, .58, .025, .06), white, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const fold = new THREE.Shape([[-.4, .26], [.4, .26], [0, -.04]].map((p) => new THREE.Vector2(...p)));
  add(letter, new THREE.ShapeGeometry(fold), Clay.mat(0xe4e2ee), [0, 0, .034]);
  add(letter, ball, red, [0, -.02, .04], [0, 0, 0], [.075, .075, .03]);
  add(scene, ball, green, [8.5, .3, .1], [0, 0, 0], [.7, .62, .6]);
  add(scene, ball, green, [7.9, .2, -.4], [0, 0, 0], [.5, .44, .5]);

  // 바닥에 닿는 곳의 그림자
  const dot = (x, z, r) => new THREE.Vector3(x, z, r);
  room.add(window.Contact(8, 6, 0, .118, [], [dot(-3.7, -1.9, .42), dot(.9, -1.9, .42), dot(-3.7, -.5, .42), dot(.9, -.5, .42)], 0x9a5a5e), window.Contact(8, 6, 0, .012, [], [dot(2.75, -1.9, .75), dot(.85, -2.75, .7)], 0x8f7560));
  me.add(window.Contact(3, 3, 0, .122, [], [dot(0, 0, 1.05)], 0x9a5a5e));
  scene.add(window.Contact(20, 5, 1, .014, [], [dot(7.2, 1.5, .55), dot(8.5, .1, 1.05), dot(7.9, -.4, .8), dot(5.1, .1, .4)], 0x8f7560));

  // 카메라: [바라보는 곳 x y z, 보이는 높이, 방향, 올려다보는 정도]
  const VIEW = [
    [.1, 1.95, 0, 7.6, .5, .26],
    [-1.1, 2.5, -.6, 6.2, .56, .2],
    [7, 1.9, 1.4, 5.4, -.16, .14],
  ];
  const NEAR = [
    [-.75, 1.95, 0, 5.9, .56, .26],
    [-1.3, 2.7, -.8, 4.2, .56, .2],
    [7.1, 1.9, 1.5, 4.8, -.12, .16],
  ];
  const secs = [...document.querySelectorAll('.part')];
  const pin = window.Pin(secs);
  const state = { scroll: 0, open: 0, turn: 0, wave: 0, hop: 0, sway: 0, post: 0, night: 0, dark: false };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  steps = [...document.querySelectorAll('.steps button')];
  const reach = () => document.documentElement.scrollHeight - innerHeight;
  const toStep = (i) => scrollTo({ top: reach() * (i + 1) / 4, behavior: still ? 'auto' : 'smooth' });
  steps.forEach((b, i) => { b.onclick = () => toStep(i); });
  // PC는 스크롤을 넷으로 나눠 가운데 두 칸을 해 온 일에 쓴다
  function target() {
    const max = reach();
    if (!mobile()) {
      const s = scrollY / max * 4;
      return s < 1 ? s : Math.max(1, s - 2);
    }
    const tops = secs.map((s) => Math.min(max, s.offsetTop - secs[0].offsetTop));
    if (scrollY < tops[1]) return scrollY / tops[1];
    const from = Math.max(tops[1], tops[2] - innerHeight * .45);
    return 1 + Math.min(1, Math.max(0, (scrollY - from) / Math.max(1, tops[2] - from)));
  }
  function stage() {
    if (!mobile()) return Math.min(2, Math.max(0, Math.round(scrollY / reach() * 4 - 1)));
    return Math.max(0, rows.filter((li) => li.getBoundingClientRect().top < innerHeight * .72).length - 1);
  }
  function aim() {
    const s = Math.min(1.999, state.scroll), i = Math.floor(s), k = i ? Math.min(1, Math.max(0, (s - i - .34) / .36)) : s - i, t = k * k * (3 - 2 * k), list = mobile() ? NEAR : VIEW;
    const [x, y, z, tall, yaw, up] = list[i].map((v, n) => v + (list[i + 1][n] - v) * t);
    const dist = tall / 2 / Math.tan(camera.fov * Math.PI / 360) * Math.max(1, (mobile() ? 1 : 1.55) / camera.aspect);
    const a = yaw + mouse.sx * .16;
    camera.position.set(x + Math.sin(a) * dist, y + dist * (up - mouse.sy * .05), z + Math.cos(a) * dist);
    camera.lookAt(x, y, z);
    room.position.x = i ? t * -4 : 0;
  }
  let seen = [];
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === seen[0] && h === seen[1]) return;
    seen = [w, h];
    renderer.setSize(w, h, false);
    if (glow) glow.size();
    camera.aspect = w / h;
    if (mobile()) camera.clearViewOffset();
    else camera.setViewOffset(w, h, -w * .2, 0, w, h);
    camera.updateProjectionMatrix();
  }

  // 낮과 밤: 건물에서 보던 하늘을 이어받는다
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  const env = Clay.mats.map((m) => [m, m.envMapIntensity]);
  function light() {
    const n = state.night, on = Math.min(1, Math.max(0, (n - .35) / .5));
    air.top.copy(mix(0x98d9bd, 0x1f1c4e, n));
    air.low.copy(mix(0xdaf4e6, 0x53468f, n));
    sun.color.copy(mix(0xfff1dc, 0xc9c2ff, n));
    sun.intensity = 2.1 - n * 1.45;
    sky.color.copy(mix(0xffffff, 0xd0c8ff, n));
    sky.groundColor.copy(mix(0xffd9b8, 0x6a4a9a, n));
    sky.intensity = .9 - n * .15;
    env.forEach(([m, v]) => { m.envMapIntensity = v * (1 - n * .5); });
    bulb.color.copy(mix(0xfff6e0, 0xffd27a, on));
    lamp.intensity = on * 9;
    cloth.emissiveIntensity = on * .55;
    screenLight.intensity = on * 2.2;
    spread.value = glow ? on : 0;
  }
  const sunBtn = document.querySelector('.sun');
  function setNight(on, sec = 1.6) {
    state.dark = on;
    gsap.to(state, { night: +on, duration: still ? 0 : sec, ease: 'power1.inOut', overwrite: 'auto', onUpdate: light });
    document.body.classList.toggle('night', on);
    sunBtn.classList.toggle('dark', on);
    sunBtn.title = on ? '낮으로 보기' : '밤으로 보기';
    sunBtn.setAttribute('aria-label', sunBtn.title);
  }
  sunBtn.onclick = () => { setNight(!state.dark); sessionStorage.sky = state.dark ? 'night' : 'day'; };
  addEventListener('pageshow', (e) => { if (e.persisted) setNight(sessionStorage.sky === 'night', 0); });

  // 첫 화면에서는 이쪽을 보고, 내려가면 돌아앉아 일한다
  let front;
  const turn = (to) => gsap.to(state, { turn: to, duration: .9, ease: 'back.inOut(1.2)', overwrite: 'auto' });
  function sit(on) {
    if (on === front) return;
    if (still || front === undefined) state.turn = +on;
    else turn(+on);
    front = on;
  }

  // 손 흔들기
  function hello(delay = 0) {
    if (state.busy || still) return;
    state.busy = true;
    if (!front) turn(1);
    gsap.timeline({ delay: front ? delay : .5, onComplete: () => { state.busy = false; if (!front) turn(0); } })
      .to(state, { wave: 1, duration: .35, ease: 'power2.out' })
      .to(state, { wave: 0, duration: .35, ease: 'power2.in' }, '+=1.5');
  }

  // 우편함 열기
  let isOpen = false;
  function mail(on) {
    if (on === isOpen) return;
    isOpen = on;
    gsap.to(state, { open: on ? 1 : 0, duration: still ? 0 : on ? 1.3 : .5, ease: on ? 'power2.inOut' : 'power2.in', overwrite: 'auto' });
  }

  // 주소를 복사하면 편지를 넣고 깃발을 흔든 다음 다시 연다
  function post() {
    if (still || state.post) return;
    gsap.timeline().to(state, { post: 1, duration: 1.9, ease: 'none' }).to(state, { post: 0, duration: 1, ease: 'none' }, '+=.7');
  }

  // 오리: 통통 튀며 한마디
  const say = document.querySelector('.say'), QUACK = ['꽥', '꽥꽥, 일하는 중이에요', '막히면 저한테 설명해 보세요', '연못에도 놀러 오세요'], LATE = ['꽥, 아직 안 자요?', '쉿, 야근 중이에요', '불 끄지 마세요', '막히면 저한테 설명해 보세요'], mouth = new THREE.Vector3();
  let quacks = 0, quiet = 0;
  function quack() {
    const words = state.dark ? LATE : QUACK;
    say.textContent = words[quacks++ % words.length];
    say.classList.add('on');
    quiet = performance.now() + 2200;
    if (!still) gsap.fromTo(state, { hop: 0 }, { hop: 1, duration: .9, ease: 'none', overwrite: 'auto', onComplete: () => { state.hop = 0; } });
  }
  function bubble(now) {
    if (!say.classList.contains('on')) return;
    if (now > quiet || state.scroll > 1.5) { say.classList.remove('on'); return; }
    duck.head.localToWorld(mouth.set(.1, 1.15, 0)).project(camera);
    const r = canvas.getBoundingClientRect(), x = r.left + (mouth.x + 1) / 2 * r.width, y = r.top + (1 - mouth.y) / 2 * r.height;
    say.style.transform = `translate(${Math.max(12, Math.min(x + 6, innerWidth - say.offsetWidth - 12))}px, ${Math.max(12, y - 52)}px)`;
  }
  const rustle = () => { if (!still) gsap.fromTo(state, { sway: 1 }, { sway: 0, duration: 1.8, ease: 'power1.out', overwrite: 'auto' }); };

  // 안내: 돌아앉아 일할 때 머리를 짚는다
  window.Cue('스크롤해서 내려가기', () => scrollTo({ top: mobile() ? secs[1].offsetTop - secs[0].offsetTop : reach() / 4, behavior: still ? 'auto' : 'smooth' }));
  const tap = window.Tap('눌러 보세요');

  // 누르기
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), hits = [[me, () => { hello(); tap.done(); }], [screen, next], [duck.root, quack], [plant, rustle], [box, () => document.querySelector('.mail').click()]];
  let brushed = false;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pt, camera);
    return hits.map(([o, run]) => [ray.intersectObject(o, true)[0], run]).filter(([h]) => h).sort((a, b) => a[0].distance - b[0].distance)[0];
  }
  canvas.addEventListener('click', (e) => { const h = pick(e); if (h) h[1](); });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouse.x = e.clientX / innerWidth - .5;
    mouse.y = e.clientY / innerHeight - .5;
    const h = e.target === canvas && pick(e), leaf = !!h && h[1] === rustle;
    canvas.classList.toggle('point', !!h && !leaf);
    if (leaf && !brushed) rustle();
    brushed = leaf;
  });

  const copy = document.querySelector('.copy');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('.mail').textContent);
      copy.textContent = '복사했습니다';
      post();
    } catch {
      copy.textContent = '주소를 길게 눌러 복사해 주세요';
    }
    setTimeout(() => { copy.textContent = '주소 복사'; }, 2000);
  };

  const part = (a, b, v = state.open) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const soft = (k) => k * k * (3 - 2 * k);
  function pose(t) {
    const { turn, wave } = state, type = 1 - Math.min(1, Math.max(0, turn));
    me.rotation.y = turn * (Math.PI + .5);
    me.position.set(-1.45, 0, .56 + Math.sin(Math.min(1, turn * 1.6) * Math.PI / 2) * .5);
    head.rotation.set(type * -.06 + Math.sin(t * 1.7) * .03 - (1 - type) * mouse.sy * .35, type * Math.sin(t * .5) * .18 + (1 - type) * mouse.sx * .7, wave * .12 + (1 - type) * Math.sin(t * .9) * .03);
    arms.forEach((g, i) => {
      const s = i ? 1 : -1, hit = type * Math.sin(t * 13 + i * 2) * .06;
      g.rotation.set(type * 1.5 + (1 - type) * .25 + hit + (i ? 0 : wave * 2.35), 0, s * (.16 - type * .32) - (i ? 0 : wave * (1.02 + Math.sin(t * 11) * .2)));
    });
    mood(t, turn > .4);
    duck.root.rotation.z = Math.sin(t * 2) * .03;
    const { hop, sway, post: sent } = state, jump = Math.abs(Math.sin(hop * Math.PI * 2)) * (1 - hop * .6);
    duck.root.position.y = 1.86 + jump * .42;
    duck.root.scale.set(.3 * (1 - jump * .08), .3 * (1 + jump * .16), .3 * (1 - jump * .08));
    steam.quaternion.copy(camera.quaternion);
    steam.material.uniforms.uT.value = t;
    leaves.rotation.z = Math.sin(t * 9) * .07 * sway;
    buds.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(t * 11 + i * 1.7) * .035 * sway; });
    const shut = soft(part(.4, .62, sent)), wag = part(.6, 1, sent);
    door.rotation.x = part(0, .45) * 1.95 * (1 - shut);
    flag.rotation.x = (1 - part(.1, .5)) * Math.PI / 2 + Math.sin(wag * Math.PI * 4) * .5 * (1 - wag);
    box.scale.setScalar(1 + Math.sin(part(.56, .8, sent) * Math.PI) * .05);
    const k = part(.35, 1) * (1 - soft(part(0, .4, sent))), out = 1 - (1 - k) ** 3;
    letter.position.set(0, 2.2 + out * .62 + (k > .98 ? Math.sin(t * 2.2) * .05 : 0), .2 + out * 1.5);
    letter.rotation.set(-out * .1, 0, out * .1);
  }

  state.scroll = target();
  let prev = 0;
  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(3, (now - prev) / 16.7);
    prev = now;
    state.scroll += (target() - state.scroll) * (still ? 1 : 1 - .94 ** dt);
    mouse.sx += (mouse.x - mouse.sx) * (1 - .95 ** dt);
    mouse.sy += (mouse.y - mouse.sy) * (1 - .95 ** dt);
    choose(stage());
    if (now - last > 4200 && !busy && state.scroll < 1.6 && !document.hidden) next();
    pin(state.scroll, mobile() ? 0 : 60, state.scroll > 1);
    sit(state.scroll < .4);
    mail(state.scroll > 1.7);
    pose(still ? 0 : now / 1000);
    aim();
    bubble(now);
    tap(Math.abs(state.scroll - 1) < .1 && !state.busy ? head : null, camera, 0, .2);
    street.intensity = Math.max(0, state.night - .35) * 13 * Math.min(1, Math.max(0, (state.scroll - 1.2) / .5));
    if (glow) glow.render(scene, camera, spread.value);
    else renderer.render(scene, camera);
  }
  addEventListener('resize', size);
  size();
  setNight(sessionStorage.sky === 'night', 0);
  light();
  sit(state.scroll < .4);
  if (front) hello(.5);
  frame();
})();
