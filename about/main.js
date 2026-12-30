(() => {
  const canvas = document.querySelector('.scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 768;
  document.querySelector('.total').textContent = window.PROJECTS.length;

  // 장면
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb5e6cf);
  scene.environment = Clay.env(renderer);
  const camera = new THREE.PerspectiveCamera(17, 1, 1, 200);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(7, 14, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 11, top: 9, bottom: -9, near: 1, far: 50 });
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xffd9b8, .9));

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
  const cream = Clay.mat(0xfff4e6, { roughness: .7 }), wood = Clay.mat(0xe9a873), white = Clay.mat(0xffffff, { roughness: .45 }), dark = Clay.mat(0x2b2558, { roughness: .4 });
  const yellow = Clay.mat(0xffc93f), red = Clay.mat(0xf2594b, { roughness: .35 }), green = Clay.mat(0x5fb85a);

  // 바닥과 깔개
  const room = group(scene);
  add(scene, Clay.box(15.8, .6, 8.6, .28, 2.6), cream, [2.1, -.3, .2]);
  add(room, Clay.box(6.4, .12, 5.2, .06, 1.9), Clay.mat(0xffa9b8, { roughness: .9 }), [-1.4, .05, .3]);

  // 책상
  const desk = group(room, -1.4, 0, -1.2);
  add(desk, Clay.box(5.4, .24, 2.2, .11, .4), wood, [0, 1.7, 0]);
  [[-2.3, -.7], [2.3, -.7], [-2.3, .7], [2.3, .7]].forEach(([x, z]) => add(desk, pill(.11, 1.3), wood, [x, .86, z]));
  add(desk, Clay.box(1.5, .1, .5, .05, .12), white, [-.1, 1.87, .72]);
  add(desk, ball, white, [.95, 1.86, .74], [0, 0, 0], [.14, .08, .2]);
  add(desk, new THREE.CylinderGeometry(.2, .17, .4, 28), red, [1.75, 2.02, .5]);
  add(desk, new THREE.TorusGeometry(.12, .04, 12, 24), red, [1.97, 2.03, .5]);
  add(room, new THREE.CylinderGeometry(.42, .32, .8, 36), white, [2.75, .4, -1.9]);
  [[0, 1.3, 0, .56], [.36, 1.72, .1, .42], [-.36, 1.8, .05, .44], [.05, 2.2, 0, .38]].forEach(([x, y, z, s]) => add(room, ball, green, [2.75 + x, y, -1.9 + z], [0, 0, 0], s));
  const duck = window.Duck(.3);
  duck.root.position.set(2.05, 1.86, -.45);
  duck.root.rotation.y = -1;
  desk.add(duck.root);

  // 모니터: 최근 작업이 차례로 올라온다
  add(desk, Clay.box(1.1, .1, .7, .05, .2), white, [0, 1.87, -.45]);
  add(desk, Clay.box(.2, .9, .16, .06), white, [0, 2.2, -.55]);
  add(desk, Clay.box(3.1, .2, 1.72, .08, .16), white, [0, 3.1, -.42], [Math.PI / 2, 0, 0]);
  const shots = window.PROJECTS.filter((p) => p.img && p.year === 2);
  const glass = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D a, b; uniform float t; varying vec2 vUv;
      void main() {
        float y = vUv.y - t;
        gl_FragColor = vec4(y < 0. ? texture2D(b, vec2(vUv.x, y + 1.)).rgb : texture2D(a, vec2(vUv.x, y)).rgb, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const screen = add(desk, new THREE.PlaneGeometry(2.9, 1.45), glass, [0, 3.1, -.315]);
  screen.castShadow = false;
  const loader = new THREE.TextureLoader();
  const load = (i, done) => loader.load(`../common/shot/${shots[i % shots.length].img}.jpg`, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    done(t);
  });
  let shot = 0, busy = true, last = 0;
  load(0, (t) => { glass.uniforms.a.value = glass.uniforms.b.value = t; busy = false; last = performance.now(); });
  function next() {
    if (busy) return;
    busy = true;
    load(++shot, (t) => {
      const u = glass.uniforms;
      u.b.value = t;
      gsap.fromTo(u.t, { value: 0 }, { value: 1, duration: still ? 0 : .9, ease: 'power3.inOut', onComplete: () => {
        if (u.a.value !== t) u.a.value.dispose();
        u.a.value = t;
        u.t.value = 0;
        busy = false;
        last = performance.now();
      } });
    });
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
  const state = { scroll: 0, open: 0, turn: 0, wave: 0 };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  function target() {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (!mobile()) return scrollY / max * (secs.length - 1);
    const tops = secs.map((s) => Math.min(max, s.offsetTop - secs[0].offsetTop));
    const i = scrollY >= tops[1] ? 1 : 0;
    return i + Math.min(1, Math.max(0, (scrollY - tops[i]) / Math.max(1, tops[i + 1] - tops[i])));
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
    camera.aspect = w / h;
    if (mobile()) camera.clearViewOffset();
    else camera.setViewOffset(w, h, -w * .2, 0, w, h);
    camera.updateProjectionMatrix();
  }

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

  // 안내: 돌아앉아 일할 때 머리를 짚는다
  window.Cue('스크롤해서 내려가기', () => scrollTo({ top: mobile() ? secs[1].offsetTop - secs[0].offsetTop : (document.documentElement.scrollHeight - innerHeight) / 2, behavior: still ? 'auto' : 'smooth' }));
  const tap = window.Tap('눌러 보세요');

  // 누르기
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), hits = [[me, () => { hello(); tap.done(); }], [screen, next], [box, () => document.querySelector('.mail').click()]];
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
    canvas.classList.toggle('point', e.target === canvas && !!pick(e));
  });

  const copy = document.querySelector('.copy');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('.mail').textContent);
      copy.textContent = '복사했습니다';
    } catch {
      copy.textContent = '주소를 길게 눌러 복사해 주세요';
    }
    setTimeout(() => { copy.textContent = '주소 복사'; }, 2000);
  };

  const part = (a, b) => Math.min(1, Math.max(0, (state.open - a) / (b - a)));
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
    door.rotation.x = part(0, .45) * 1.95;
    flag.rotation.x = (1 - part(.1, .5)) * Math.PI / 2;
    const k = part(.35, 1), out = 1 - (1 - k) ** 3;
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
    if (now - last > 3200 && state.scroll < 1.6 && !document.hidden) next();
    pin(state.scroll, mobile() ? 0 : 60, state.scroll > 1);
    sit(state.scroll < .4);
    mail(state.scroll > 1.7);
    pose(still ? 0 : now / 1000);
    aim();
    tap(Math.abs(state.scroll - 1) < .1 && !state.busy ? head : null, camera, 0, .2);
    renderer.render(scene, camera);
  }
  addEventListener('resize', size);
  size();
  sit(state.scroll < .4);
  if (front) hello(.5);
  frame();
})();
