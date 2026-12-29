(() => {
  const canvas = document.querySelector('.scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 768;
  const LIST = window.PROJECTS;
  const YEAR = ['2021–2022', '2023–2024', '2025–2026'];
  const PINK = 0xff9fc0, INK = '#d94b80';
  const TILT = 1.0, FOV = 30;
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // 장면
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PINK);
  scene.environment = Clay.env(renderer);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 200);
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
  sun.shadow.bias = -.0005;
  sun.shadow.normalBias = .03;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0xff9fc0, .75));

  // 해를 그림자 칸 크기에 맞춰 옮겨 그림자가 지글거리지 않게
  const SNAP = 15 * 40 / 2048 * Math.SQRT2;

  // 물결: 화면(GLSL)과 떠 있는 것(JS)이 같은 식을 쓴다
  const MAX = 16;
  const rings = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, -99, 0));
  const uni = { uR: { value: rings }, uT: { value: 0 } };
  let turn = 0;
  const ripple = (x, z, amp) => { rings[turn].set(x, z, uni.uT.value, amp); turn = (turn + 1) % MAX; };
  const WAVE = `
    uniform vec4 uR[${MAX}]; uniform float uT;
    vec3 wave(vec2 p) {
      float h = .035 * sin(p.x * .9 + uT * .9) + .03 * sin(p.y * 1.3 - uT * .7 + p.x * .5);
      vec2 g = vec2(.0315 * cos(p.x * .9 + uT * .9) + .015 * cos(p.y * 1.3 - uT * .7 + p.x * .5), .039 * cos(p.y * 1.3 - uT * .7 + p.x * .5));
      for (int i = 0; i < ${MAX}; i++) {
        vec4 r = uR[i];
        float a = uT - r.z;
        if (r.w <= 0. || a > 4.5) continue;
        vec2 d = p - r.xy;
        float l = length(d) + .0001, w = .7 + a * .5, e = (l - a * 3.4) / w;
        float k = r.w * exp(-e * e - a * .9), f = (l - a * 3.4) * 3.6;
        h += k * cos(f);
        g += d / l * k * (-3.6 * sin(f) - 2. * e / w * cos(f));
      }
      return vec3(h, g);
    }`;
  function wave(x, z) {
    const t = uni.uT.value;
    let h = .035 * Math.sin(x * .9 + t * .9) + .03 * Math.sin(z * 1.3 - t * .7 + x * .5), gx = 0, gz = 0, px = 0, pz = 0;
    rings.forEach((r) => {
      const a = t - r.z;
      if (r.w <= 0 || a > 4.5) return;
      const dx = x - r.x, dz = z - r.y, l = Math.hypot(dx, dz) + .0001, w = .7 + a * .5, e = (l - a * 3.4) / w;
      if (e * e > 6) return;
      const k = r.w * Math.exp(-e * e - a * .9), f = (l - a * 3.4) * 3.6, s = k * (-3.6 * Math.sin(f) - 2 * e / w * Math.cos(f));
      h += k * Math.cos(f);
      gx += dx / l * s; gz += dz / l * s;
      px += dx / l * k; pz += dz / l * k;
    });
    return { h, gx, gz, px, pz };
  }

  // 물
  const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { ...uni, uC: { value: new THREE.Color(PINK) } },
    vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${WAVE}
      uniform vec3 uC; varying vec2 vP;
      float net(vec2 p) {
        p = p * .4 + .16 * sin(p.yx * .9 + uT * .4);
        vec2 n = floor(p), f = fract(p);
        float a = 9., b = 9.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y), o = fract(sin(vec2(dot(n + g, vec2(127.1, 311.7)), dot(n + g, vec2(269.5, 183.3)))) * 43758.5);
          float d = length(g + .5 + .36 * sin(uT * .5 + 6.28 * o) - f);
          if (d < a) { b = a; a = d; } else b = min(b, d);
        }
        return 1. - smoothstep(.03, .15, b - a);
      }
      void main() {
        vec3 w = wave(vP);
        float s = dot(-w.yz, vec2(-.55, -.83));
        vec3 c = uC;
        c = mix(c, vec3(1., .86, .92), net(vP + w.yz * 1.4) * .42);
        c = mix(c, vec3(1.), smoothstep(.1, .22, s) * .55);
        c = mix(c, vec3(.89, .3, .53), smoothstep(.1, .3, -s) * .28);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = -3;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: 0xa81f58, opacity: .3, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = .02;
  shade.receiveShadow = true;
  scene.add(water, shade);

  // 물 밑에 쓴 글씨: 물결 따라 일렁인다
  function text(str, size, color = INK) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '200px "Bagel Fat One"';
    g.font = font;
    c.width = Math.ceil(g.measureText(str).width) + 40;
    c.height = 260;
    g.font = font;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.fillText(str, 20, 136);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size * c.width / c.height, size), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...uni, map: { value: map }, uS: { value: new THREE.Vector2(size * c.width / c.height, size) } },
      vertexShader: 'varying vec2 vP, vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${WAVE}
        uniform sampler2D map; uniform vec2 uS; varying vec2 vP, vUv;
        void main() {
          vec2 g = wave(vP).yz;
          gl_FragColor = texture2D(map, vUv + vec2(g.x, -g.y) * .8 / uS);
          #include <colorspace_fragment>
        }`,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = .01;
    m.renderOrder = -1;
    m.userData.w = size * c.width / c.height;
    scene.add(m);
    return m;
  }

  // 이름을 n줄로: 띄어쓰기나 괄호에서 먼저 나눈다
  function split(str, n) {
    const rows = [];
    for (; n > 1; n--) {
      const mid = str.length / n, cuts = [...str].map((ch, i) => (ch === ' ' || ch === '(' || str[i - 1] === ')' ? i : -1)).filter((i) => i > 1);
      const near = cuts.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0], at = near && Math.abs(near - mid) < 3.5 ? near : Math.round(mid);
      rows.push(str.slice(0, at).trim());
      str = str.slice(at).trim();
    }
    return [...rows, str].filter(Boolean);
  }

  // 이름표
  function label(str, w, h, px, color, lines = 1) {
    const c = document.createElement('canvas'), k = 90;
    c.width = w * k; c.height = h * k;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fit = (rows) => {
      g.font = '700 100px "IBM Plex Sans KR"';
      const wide = Math.max(...rows.map((r) => g.measureText(r).width));
      return { rows, size: Math.min(px, (c.width - 8) / wide * 100, c.height / rows.length / 1.2) };
    };
    const best = Array.from({ length: lines }, (_, i) => fit(split(str, i + 1))).reduce((a, b) => (b.size > a.size * 1.08 ? b : a));
    g.font = `700 ${best.size}px "IBM Plex Sans KR"`;
    best.rows.forEach((r, i) => g.fillText(r, c.width / 2, c.height / 2 + (i - (best.rows.length - 1) / 2) * best.size * 1.2));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  // 떠 있는 작업 화면과 연잎
  const loader = new THREE.TextureLoader();
  const plane = new THREE.PlaneGeometry(1, 1);
  const foam = Clay.mat(0xfff6ec, { roughness: .5 });
  const greens = [0x4fae62, 0x6cc25a, 0x3f9c70].map((c) => Clay.mat(c, { roughness: .5 }));
  const petal = Clay.mat(0xffffff, { roughness: .4 }), heart = Clay.mat(0xffd21f);
  const leafGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(.12, 0);
    s.absarc(0, 0, 1, .26, Math.PI * 2 - .26, false);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 40 });
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  const ball = new THREE.SphereGeometry(1, 16, 12);
  const lotus = Clay.merge([0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = i / 7 * Math.PI * 2;
    return [ball, [Math.cos(a) * .2, .1, Math.sin(a) * .2], [0, -a, .5], [.22, .07, .12]];
  }));

  const stuff = LIST.map((p, i) => {
    const root = new THREE.Group(), raft = new THREE.Group();
    root.add(raft);
    root.visible = false;
    scene.add(root);
    return { p, card: !!p.img, root, raft, x: 0, z: 0, s: 4, ox: 0, oz: 0, vx: 0, vz: 0, up: 0, spin: (i * 7 % 13) / 13 * .16 - .08, ready: false };
  });

  function dress(it) {
    it.ready = true;
    const { p, s, raft, root } = it;
    raft.clear();
    if (it.tag) root.remove(it.tag);
    if (it.card) {
      const f = new THREE.Mesh(Clay.box(s + .24, .2, s / 2 + .24, .08, .16), foam);
      f.castShadow = f.receiveShadow = true;
      it.pic = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xfff6ec }));
      it.pic.scale.set(s, s / 2, 1);
      it.pic.rotation.x = -Math.PI / 2;
      it.pic.position.y = .105;
      raft.add(f, it.pic);
      loader.load(`../common/shot/s/${p.img}.jpg`, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        it.pic.material.map = t;
        it.pic.material.color.set(0xffffff);
        it.pic.material.needsUpdate = true;
      });
      it.tag = label(p.name, Math.max(s, 4), .5, 31, '#6b1238');
      it.tag.position.set(0, .06, s / 4 + .62);
      root.add(it.tag);
    } else {
      const n = LIST.indexOf(p), l = new THREE.Mesh(leafGeo, greens[n % 3]);
      l.scale.set(s / 2, 1, s / 2);
      l.rotation.y = n * 1.7;
      l.castShadow = l.receiveShadow = true;
      const t = label(p.name, s * .78, s * .5, 30, '#fff', 3);
      t.position.y = .1;
      raft.add(l, t);
      if (n % 4 === 0) {
        const f = new THREE.Mesh(lotus, petal), y = new THREE.Mesh(ball, heart);
        f.position.set(s * .36, .1, -s * .34);
        y.position.set(s * .36, .2, -s * .34);
        y.scale.setScalar(.1);
        f.castShadow = true;
        raft.add(f, y);
      }
    }
    raft.traverse((o) => { o.userData.it = it; });
  }

  // 자리 배치: [x, z, 너비] 묶음과 다음 줄까지 거리
  const WIDE = {
    2: [[[[-4.9, 0, 6.4], [4.6, 1.2, 5]], 6], [[[-6.6, 1.3, 4.3], [.2, 0, 5.6], [6.8, 1.6, 4.2]], 6.4], [[[-4.6, 1.2, 5], [4.6, 0, 6.6]], 6.2]],
    1: [[[[-6.4, 0, 4.6], [.1, 1.3, 4.6], [6.5, .2, 4.6]], 5], [[[-5.8, 1.2, 5.2], [.8, 0, 4.4], [6.7, 1.5, 4.2]], 5.2]],
    0: [[[[-7, .2, 3.9], [-.4, 1, 3.9], [6.4, 0, 3.9]], 5], [[[-6, 1.1, 3.9], [.6, 0, 3.9], [7, 1.2, 3.9]], 5]],
    leaf: [[[-3.7, 1.4], [3, -.5], [8.9, 2.4]], [[-2.7, -.9], [3.8, 1.6], [-9, -1.4]]],
    title: 3.4, width: 21,
  };
  const TALL = {
    2: [[[[0, 0, 7]], 6.1]],
    1: [[[[-2.25, 0, 4], [2.3, 1.3, 4]], 4.4]],
    0: [[[[-2.3, 0, 3.7], [2.3, 1.2, 3.7]], 5.6]],
    leaf: [[[-2.9, 3.1], [.4, 3.9]], [[-1.2, 3.2], [3, 4]]],
    title: 1.9, width: 10,
  };
  let map = WIDE, length = 0, hero = [], titles = [];
  function layout() {
    map = mobile() ? TALL : WIDE;
    seed = 11;
    let z = mobile() ? 13 : 12.5;
    [2, 1, 0].forEach((year) => {
      const t = titles[year];
      t.scale.setScalar(map.title / 3.4);
      t.position.z = z;
      z += mobile() ? 4 : 5;
      const cards = stuff.filter((it) => it.p.year === year && it.card), leaves = stuff.filter((it) => it.p.year === year && !it.card);
      const rows = [];
      for (let left = cards.length, i = 0; left > 0; i++) {
        const row = map[year][i % map[year].length];
        rows.push(row);
        left -= row[0].length;
      }
      rows.forEach(([slots, gap], i) => {
        slots.forEach(([x, dz, s]) => { const it = cards.shift(); if (it) place(it, x + rnd() * .4 - .2, z + dz, s); });
        const need = Math.min(year ? 1 : 9, Math.ceil(leaves.length / (rows.length - i)));
        for (let k = 0; k < need; k++) {
          const spot = map.leaf[i % 2][k % map.leaf[0].length];
          place(leaves.shift(), spot[0] + rnd() * .3, z + spot[1] + (k >= map.leaf[0].length ? 2.2 : 0), (mobile() ? 1.9 : 2.2) + rnd() * .3);
        }
        z += gap;
      });
      z += 2.5;
    });
    settle();
    length = z + 3;
    hero.forEach((m, i) => {
      m.scale.setScalar(mobile() ? 8.4 / m.userData.w : 9.2 / m.userData.w);
      m.position.set(mobile() ? 0 : i * 10 - 5, .01, mobile() ? i * 5.2 - 5 : -1.4);
    });
    document.querySelector('.depth').style.height = `${Math.round((length / view().tall + 1) * 100 * (mobile() ? .9 : .8))}vh`;
  }
  // 연잎이 화면이나 이름을 가리지 않게 밀어 둔다
  function settle() {
    const leaves = stuff.filter((it) => !it.card), edge = map.width / 2 - 1;
    for (let n = 0; n < 60; n++) leaves.forEach((a) => stuff.forEach((b) => {
      if (a === b || Math.abs(a.z - b.z) > 6) return;
      const r = a.s / 2 + (b.card ? .3 : b.s / 2 + .1);
      const x = b.card ? clamp(a.x, b.x - b.s / 2, b.x + b.s / 2) : b.x, z = b.card ? clamp(a.z, b.z - b.s / 4 - .3, b.z + b.s / 4 + .7) : b.z;
      const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz);
      if (d >= r) return;
      if (d < .01) a.z += .3;
      else { a.x = clamp(a.x + dx / d * (r - d) * .5, -edge, edge); a.z += dz / d * (r - d) * .5; }
    }));
  }
  function place(it, x, z, s) {
    Object.assign(it, { x, z, ox: 0, oz: 0 });
    if (it.s !== s && it.ready) it.ready = false;
    it.s = s;
  }

  // 화면에 들어오는 연못 크기
  const view = () => {
    const slope = 2 * Math.tan(FOV * Math.PI / 360), wide = map.width / slope / camera.aspect;
    const dist = mobile() ? wide : Math.max(22, wide);
    return { dist, tall: dist * slope / Math.sin(TILT) };
  };

  // 오리
  const BIG = mobile() ? .92 : 1.15;
  const duck = window.Duck(BIG);
  duck.x = 3.4; duck.z = 2; duck.turn = -2.4;
  scene.add(duck.root);
  const babies = [];
  const breads = [];
  let eaten = 0;
  const toast = Clay.box(.62, .2, .56, .09, .16), crumb = Clay.box(.48, .06, .42, .03, .12);
  const crust = Clay.mat(0xc9793a), white = Clay.mat(0xffe9c4);

  // 말풍선
  const say = document.querySelector('.say');
  let quiet = 0, last = '';
  function talk(str, sec = 2.4, force = true) {
    if (!force && quiet > 0) return;
    if (str === last && quiet > 0) return;
    last = str;
    say.textContent = str;
    say.classList.add('on');
    quiet = sec;
  }
  const YUM = ['꽥, 맛있다', '한 개만 더요', '바삭하네요', '저 아직 배고파요', '빵 냄새 최고예요'];
  const IDLE = ['막히면 저한테 설명해 보세요', '빵 없어요?', '화면을 누르면 크게 보여요', '연잎은 문 닫은 사이트예요', '코드 보다가 놀러 왔어요?'];

  function feed(x, z) {
    if (breads.length > 7) return;
    const g = new THREE.Group(), a = new THREE.Mesh(toast, crust), b = new THREE.Mesh(crumb, white);
    b.position.y = .09;
    a.castShadow = true;
    g.add(a, b);
    g.position.set(x, 6, z);
    g.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
    scene.add(g);
    breads.push({ g, x, z, vy: 0, wet: false });
  }

  function eat(b) {
    breads.splice(breads.indexOf(b), 1);
    gsap.to(b.g.scale, { x: 0, y: 0, z: 0, duration: .25, onComplete: () => scene.remove(b.g) });
    gsap.fromTo(duck, { peck: 0 }, { peck: 1, duration: .16, yoyo: true, repeat: 3, ease: 'power2.inOut' });
    ripple(b.x, b.z, .1);
    eaten++;
    gsap.to(duck.root.scale, { x: BIG + Math.min(.35, eaten * .02), y: BIG + Math.min(.35, eaten * .025), z: BIG + Math.min(.4, eaten * .03), duration: .5, ease: 'elastic.out(1,.4)' });
    if (eaten % 3 === 0 && babies.length < 6) {
      const c = window.Duck(.01, [0xffe066, 0xffd21f, 0xfff0a0][babies.length % 3]), front = babies[babies.length - 1] || duck;
      Object.assign(c, { x: front.x - 1, z: front.z + .6 });
      gsap.to(c.root.scale, { x: .5, y: .5, z: .5, duration: .7, delay: .3, ease: 'back.out(2)' });
      scene.add(c.root);
      babies.push(c);
      talk('아기 오리가 따라왔어요', 3);
    } else talk(YUM[eaten % YUM.length], 1.8);
  }

  // 입력
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), hitPos = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const mouse = { x: 0, z: 0, sx: innerWidth / 2, sy: innerHeight / 2, fresh: 0, lx: 0, lz: 0 };
  let over = null;
  const aimAt = (sx, sy) => {
    pt.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2);
    ray.setFromCamera(pt, camera);
    ray.ray.intersectPlane(ground, hitPos);
  };
  const pick = () => {
    const h = ray.intersectObjects(stuff.filter((it) => it.root.visible).map((it) => it.raft), true)[0];
    return h ? h.object.userData.it : null;
  };
  const hoverTo = (it) => {
    if (it === over) return;
    if (over) gsap.to(over, { up: 0, duration: .5, ease: 'power2.out' });
    if (it && it.card) gsap.to(it, { up: 1, duration: .5, ease: 'back.out(2)' });
    over = it;
    canvas.classList.toggle('point', !!(it && it.card));
    if (it && !it.card) talk(`${it.p.name}, 문을 닫았어요`, 2.2);
  };
  addEventListener('pointermove', (e) => {
    if (e.target !== canvas) { hoverTo(null); return; }
    mouse.sx = e.clientX; mouse.sy = e.clientY;
    aimAt(e.clientX, e.clientY);
    mouse.x = hitPos.x; mouse.z = hitPos.z;
    mouse.fresh = 3;
    if (Math.hypot(mouse.x - mouse.lx, mouse.z - mouse.lz) > 1.6) {
      if (!still && e.pointerType === 'mouse') ripple(mouse.x, mouse.z, .045);
      mouse.lx = mouse.x; mouse.lz = mouse.z;
    }
    if (e.pointerType === 'mouse') hoverTo(pick());
  });
  canvas.addEventListener('click', (e) => {
    aimAt(e.clientX, e.clientY);
    const it = (e.pointerType !== 'touch' && over) || pick();
    if (!it) { feed(hitPos.x, hitPos.z); return; }
    if (!it.card) { ripple(hitPos.x, hitPos.z, .16); hoverTo(null); hoverTo(it); return; }
    const [l, r] = [-.5, .5].map((x) => it.pic.localToWorld(new THREE.Vector3(x, 0, 0)).project(camera)).map((v) => ({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }));
    Viewer.open(it.p, { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, w: Math.hypot(r.x - l.x, r.y - l.y) });
    tap.done();
  });
  document.querySelector('.up').onclick = () => scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
  document.querySelector('.total').textContent = LIST.length;

  // 오리 헤엄
  function swim(o, tx, tz, stop, top, dt, flow) {
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
    const v = d > stop ? Math.min(top, (d - stop) * 2.2 + .4) : 0;
    const k = 1 - Math.exp(-dt * 4);
    o.vx += (dx / (d || 1) * v - o.vx) * k;
    o.vz += (dz / (d || 1) * v - o.vz) * k;
    o.x += o.vx * dt; o.z += o.vz * dt;
    const s = Math.min(6, Math.hypot(o.vx, o.vz + flow));
    o.go = s > (o.go ? .35 : .9);
    const a = o.go ? Math.atan2(-o.vz - flow, o.vx) : -1.25;
    o.turn += Math.atan2(Math.sin(a - o.turn), Math.cos(a - o.turn)) * (1 - Math.exp(-dt * (o.go ? 4 : 2.5)));
    o.beat += dt * (3 + s * .7);
    return s;
  }
  function pose(o, s, t, size) {
    const w = wave(o.x, o.z);
    o.root.position.set(o.x, w.h * .8 + .02, o.z);
    o.root.rotation.y = o.turn;
    o.body.rotation.z = Math.sin(t * 2.2 + size * 5) * .03 - o.peck * .3;
    o.body.rotation.x = Math.sin(o.beat) * (.03 + s * .01);
    o.head.rotation.z = -o.peck * .5 + Math.sin(t * 1.4) * .04;
    o.wings.forEach((m, i) => { m.rotation.x = (i ? 1 : -1) * (-.22 + Math.max(0, Math.sin(t * 9)) * Math.min(.7, Math.max(0, s - 4) * .12)); });
  }

  const wander = { x: 2, z: 3, t: 0 };
  let nextIdle = 6, wake = 0, flow = 0;
  function life(dt, t, look, move) {
    flow += ((dt ? move / dt : 0) - flow) * (1 - Math.exp(-dt * 5));
    const rush = Math.abs(flow) > 1.5;
    [duck, ...babies].forEach((o) => { o.z += move; });
    const { tall } = view(), half = map.width / 2 - 1.2;
    const bread = breads.filter((b) => b.wet).sort((a, b) => Math.hypot(a.x - duck.x, a.z - duck.z) - Math.hypot(b.x - duck.x, b.z - duck.z))[0];
    mouse.fresh -= dt;
    let tx, tz, stop = 0, top = 5;
    if (bread) { tx = bread.x; tz = bread.z; top = 8; stop = 0; }
    else if (over && over.card) { tx = over.x + over.ox + (over.x > 0 ? -1 : 1) * (over.s / 2 + 1.3); tz = over.z + over.oz + .6; stop = .3; }
    else if (mouse.fresh > 0) { tx = mouse.x; tz = mouse.z; stop = 2.2; }
    else {
      wander.t -= dt;
      if (wander.t < 0) { wander.t = 3 + rnd() * 3; wander.x = (rnd() - .5) * half * 1.6; wander.z = (rnd() - .4) * tall * .5; }
      tx = wander.x; tz = look + wander.z; stop = .5; top = 2.2;
    }
    if (look < 3) tz = Math.min(tz, bread ? tz : look + tall * .16);
    const s = swim(duck, clamp(tx, -half, half), clamp(tz, look - tall * .42, look + tall * .36), stop, top, dt, flow);

    // 화면에 부딪히면 돌아가고, 빵을 쫓을 때는 밀고 지나간다
    stuff.forEach((it) => {
      if (!it.root.visible) return;
      const x = duck.x - it.x - it.ox, z = duck.z - it.z - it.oz, rx = it.s / 2 + .9, rz = (it.card ? it.s / 4 : it.s / 2) + .8, d = Math.hypot(x / rx, z / rz);
      if (d >= 1) return;
      const f = (1 - d) * dt * 9, l = Math.hypot(x, z) || 1;
      const push = bread ? 7 : 2.4;
      if (!bread && !rush) { duck.x += x / l * f * 1.6; duck.z += z / l * f * 1.6; }
      it.vx -= x / l * f * push; it.vz -= z / l * f * push;
    });
    if (bread && Math.hypot(bread.x - duck.x, bread.z - duck.z) < 1.5) eat(bread);
    wake -= dt * s;
    if (wake < 0 && s > .6 && !still) { wake = 1.5; ripple(duck.x - Math.cos(duck.turn), duck.z + Math.sin(duck.turn), Math.min(.09, .025 + s * .012)); }
    pose(duck, s, t, 1);
    let front = duck;
    babies.forEach((b, i) => {
      const sb = swim(b, front.x - Math.cos(front.turn) * .6, front.z + Math.sin(front.turn) * .6, i ? .75 : 1.3, 24, dt, flow);
      pose(b, sb, t + i, .5 + i * .1);
      front = b;
    });

    if (Math.abs(flow) > 26) talk('어지러워요, 천천히요', 1.6, false);
    nextIdle -= dt;
    if (nextIdle < 0) { nextIdle = 9 + rnd() * 5; talk(IDLE[Math.floor(rnd() * IDLE.length)], 3, false); }
  }

  // 말풍선 위치
  const headPos = new THREE.Vector3();
  function bubble(dt) {
    quiet -= dt;
    if (quiet < 0) say.classList.remove('on');
    duck.head.localToWorld(headPos.set(.1, 1.15, 0)).project(camera);
    const x = clamp((headPos.x + 1) / 2 * innerWidth + 14, 12, innerWidth - say.offsetWidth - 12), y = clamp((1 - headPos.y) / 2 * innerHeight - 62, 12, innerHeight - 120);
    say.style.transform = `translate(${x}px, ${y}px)`;
  }

  function size() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    layout();
  }

  const total = () => document.documentElement.scrollHeight - innerHeight;
  const goal = () => scrollY / total() * length;
  // 안내: 멈춰 있을 때 가운데 화면 하나를 짚는다
  window.Cue('스크롤해서 둘러보기');
  const tap = window.Tap('화면을 눌러 보세요');
  let best = null;
  function point() {
    if (Math.abs(goal() - look) > .4 || look < 4 || look > length - 6) best = null;
    else if (!best) {
      const near = (it) => Math.hypot(it.x, it.z - look);
      best = stuff.filter((it) => it.card && it.root.visible && near(it) < 9).sort((a, b) => near(a) - near(b))[0];
    }
    tap(over || !best ? null : best.pic, camera);
  }

  const intro = document.querySelector('.intro'), outro = document.querySelector('.outro');
  let look = 0, prev = performance.now(), wideWas = innerWidth;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - prev) / 1000 || 0), t = uni.uT.value += still ? 0 : dt, from = look;
    prev = now;
    look += (goal() - look) * (still ? 1 : 1 - Math.exp(-dt * 6));
    const { dist, tall } = view(), sunZ = Math.round(look / SNAP) * SNAP;
    camera.position.set(0, Math.sin(TILT) * dist, look + Math.cos(TILT) * dist);
    camera.lookAt(0, 0, look);
    camera.updateMatrixWorld();
    water.position.z = shade.position.z = look;
    sun.position.set(-9, 22, sunZ - 9);
    sun.target.position.set(0, 0, sunZ);
    sun.target.updateMatrixWorld();
    if (mouse.fresh > 0) { aimAt(mouse.sx, mouse.sy); mouse.x = hitPos.x; mouse.z = hitPos.z; }

    stuff.forEach((it) => {
      const near = Math.abs(it.z - look) < tall * .72 + 3;
      if (near && !it.ready) dress(it);
      it.root.visible = near && it.ready;
      if (!near) { it.ox = it.oz = it.vx = it.vz = 0; return; }
      const w = wave(it.x + it.ox, it.z + it.oz), k = Math.exp(-dt * 1.8);
      it.vx = (it.vx + (w.px * 17 - it.ox * 3) * dt) * k;
      it.vz = (it.vz + (w.pz * 17 - it.oz * 3) * dt) * k;
      it.ox += it.vx * dt; it.oz += it.vz * dt;
      it.root.position.set(it.x + it.ox, 0, it.z + it.oz);
      it.raft.position.y = (it.card ? .34 + it.s * .045 : .16) + w.h * 1.1 + it.up * .7;
      const lean = it.card ? .4 : .18;
      it.raft.rotation.set((it.card ? .2 : 0) + clamp(w.gz, -.6, .6) * lean + it.up * .22, it.spin * (1 - it.up), clamp(-w.gx, -.6, .6) * lean);
    });
    breads.slice().forEach((b) => {
      if (Math.abs(b.z - look) > tall) { breads.splice(breads.indexOf(b), 1); scene.remove(b.g); return; }
      if (!b.wet) {
        b.vy -= dt * 22;
        b.g.position.y += b.vy * dt;
        b.g.rotation.x += dt * 5;
        if (b.g.position.y > .1) return;
        b.wet = true;
        ripple(b.x, b.z, .42);
        gsap.to(b.g.rotation, { x: .06, z: .05, duration: .3 });
        if (Math.hypot(b.x - duck.x, b.z - duck.z) > 3) talk('빵이다!', 1.2);
      }
      const w = wave(b.x, b.z);
      b.g.position.y = .1 + w.h;
    });
    life(dt, t, look, look - from);
    bubble(dt);
    point();

    intro.style.opacity = clamp(1 - look / 4);
    const end = clamp((look - length + 6) / 4);
    outro.style.opacity = end;
    outro.style.visibility = end > .01 ? 'visible' : 'hidden';
    outro.querySelector('.up').style.pointerEvents = end > .8 ? 'auto' : 'none';
    outro.querySelector('.desc').textContent = eaten ? `오리가 빵 ${eaten}개를 먹었습니다.` : '오리는 아직 빵을 못 먹었습니다.';
    renderer.render(scene, camera);
  }

  addEventListener('scroll', () => hoverTo(null), { passive: true });
  addEventListener('resize', () => { if (innerWidth !== wideWas) { wideWas = innerWidth; size(); } else { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } });

  Promise.all([document.fonts.load('200px "Bagel Fat One"', '작업연못0123456–'), document.fonts.load('700 30px "IBM Plex Sans KR"', LIST.map((p) => p.name).join(''))]).finally(() => {
    hero = [text('작업', 9.4), text('연못', 9.4)];
    titles = YEAR.map((y) => text(y, 3.4));
    size();
    look = goal();
    duck.z += look;
    frame(performance.now());
    setTimeout(() => talk('꽥. 빵 있어요?', 3.5), 900);
  });
})();
