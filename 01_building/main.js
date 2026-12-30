(() => {
  const canvas = document.querySelector('.scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = window.PROJECTS, root = document.documentElement;
  const mobile = () => innerWidth < 768;

  // 연도별 층 규격: 앞면·옆면 창 수, 유리 높이, 창살 수, 흰 띠 높이
  const BLOCK = [
    { front: 7, side: 5, h: .62, bars: 3, band: .5 },
    { front: 5, side: 3, h: .88, bars: 4, band: .56 },
    { front: 3, side: 2, h: 1.42, bars: 6, band: .62 },
  ];
  // 유리 폭(창이 있는 폭 + 계단실)과 깊이, 흰 띠가 튀어나온 길이
  const RUN = 8.4, CORE = 1.7, W = RUN + CORE, D = 6, OUT = .36, LOBBY = 1.75;

  // 장면
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: mobile() });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const air = window.Sky(scene), glow = mobile() ? null : window.Glow(renderer);
  const camera = new THREE.PerspectiveCamera(17, 1, 1, 200);
  const sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 24, bottom: -10, near: 1, far: 80 });
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  sun.target.position.y = 6;
  const rim = new THREE.DirectionalLight(0x9aa6ff, 1);
  rim.position.set(-16, 8, 6);
  const lamps = [[-5.4, 4.7], [1.7, 5], [4.2, 5]].map(([x, z], i) => {
    const l = new THREE.PointLight(0xffb45a, 0, 13, 1.2);
    l.position.set(x, i < 2 ? 2.6 : 1.5, z);
    scene.add(l);
    return l;
  });
  scene.add(sky, sun, sun.target, rim);
  scene.environment = Clay.env(renderer);

  // 흰 벽: 아래로 갈수록 은은하게 어둡다
  const walls = [];
  function white(h, low = 'vec3(.74, .71, .79)', day = 0xefe7e4, night = 0xc4c3dd) {
    const m = Clay.mat(day, { roughness: .8 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uH = { value: h / 2 };
      s.vertexShader = 'varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
      s.fragmentShader = 'uniform float uH; varying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix(${low}, vec3(1.), smoothstep(-uH, uH * .6, vH));`);
    };
    m.customProgramCacheKey = () => low;
    walls.push([m, new THREE.Color(day), new THREE.Color(night)]);
    return m;
  }
  const stone = white(20, 'vec3(.86, .84, .88)'), cream = Clay.mat(0xfff1df, { roughness: .7 }), wood = Clay.mat(0xb5714a);
  const copper = Clay.mat(0xcf8a66, { roughness: .45 }), inside = Clay.mat(0x5d6f92), pool = Clay.mat(0x86cdee, { roughness: .12 });
  const loader = new THREE.TextureLoader();
  const pane = new THREE.PlaneGeometry(1, 1);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const tower = new THREE.Group();
  scene.add(tower);

  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // 창문: 불빛 위로 블라인드가 올라가며 작업 화면이 드러남
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  function glassMat(p, w, h, bars) {
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false, map: blank });
    const show = { value: 0 }, tint = { value: 1 }, day = { value: 1 }, on = { value: 1 }, spread = { value: 0 };
    const size = { value: new THREE.Vector3(w, h, bars) }, crop = { value: Math.min(1, h * 2 / w) };
    if (p.img) {
      mat.map = loader.load(`../common/shot/s/${p.img}.jpg`, (map) => { if (room) renderer.initTexture(map); dirty = true; });
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.anisotropy = 8;
    }
    mat.userData = { show, tint, day, on, spread };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uShow: show, uTint: tint, uDay: day, uOn: on, uSpread: spread, uSize: size, uCrop: crop });
      s.fragmentShader = 'uniform float uShow, uTint, uDay, uOn, uSpread, uCrop; uniform vec3 uSize;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 at = vMapUv * uSize.xy;
        float slant = at.x * .8 + at.y;
        float shine = step(.5, fract(slant * .55)) * step(fract(slant * .55), .68);
        diffuseColor.rgb *= mix(.82, 1.12, vMapUv.y) + shine * .1 * uDay;
        float cell = abs(fract(vMapUv.x * uSize.z + .5) - .5) / uSize.z * uSize.x;
        float soft = fwidth(at.x);
        float grid = (1. - smoothstep(.012 - soft * .5, .012 + soft * .5, cell)) * step(.04, vMapUv.x) * step(vMapUv.x, .96);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .16, .1), vec3(.62, .27, .15), uDay) * mix(.12, 1., uOn), grid * .85);
        float edge = uShow * 1.06, open = step(vMapUv.y, edge) * step(.001, uShow), bar = open * step(edge - .06, vMapUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vec2(vMapUv.x, 1. - (1. - vMapUv.y) * uCrop)).rgb * uTint, open) * (1. - bar * .5);
        diffuseColor.rgb *= 1. - (1. - open * .7) * .42 * smoothstep(uSize.y * .5, 0., uSize.y - at.y);`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= 1. - uSpread * (1. - open);');
    };
    return mat;
  }

  // 층 쌓기
  const floors = [], panes = [], mark = [];
  // 인트로 방 전등: 조명 수가 바뀌면 화면이 늦게 떠서 늘 둔다
  const bulb = new THREE.PointLight(0xfff3e4, 0, 5, 1);
  scene.add(bulb);
  let room = null;
  const GROUND = .25;
  let top = GROUND + LOBBY;

  const place = (b, i) => {
    const gapF = RUN / b.front, gapS = D / b.side;
    if (i < b.front) return [(i + .5) * gapF - W / 2, D / 2, 0, gapF];
    i -= b.front;
    if (i < b.side) return [W / 2, D / 2 - (i + .5) * gapS, Math.PI / 2, gapS];
    i -= b.side;
    if (i < b.front) return [RUN - W / 2 - (i + .5) * gapF, -D / 2, Math.PI, gapF];
    i -= b.front;
    return [-W / 2, (i + .5) * gapS - D / 2, -Math.PI / 2, gapS];
  };
  const lobby = [];
  const lamp = (parent, w, h, bars, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(pane, glassMat({}, w, h, bars));
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    parent.add(m);
    lobby.push(m);
  };
  const coreX = W / 2 - CORE / 2, postX = [coreX - CORE / 2 + .08, W / 2 + .1];

  // 층 하나: 유리 띠, 구리 창살, 계단실 기둥, 흰 띠
  function shell(g, h, band, copperGeo) {
    g.userData.core = add(g, Clay.box(W - .08, h, D - .08, .01, .05), inside, 0, h / 2, 0);
    if (copperGeo) add(g, copperGeo, copper, 0, 0, 0);
    [1, -1].forEach((s) => {
      postX.forEach((x) => add(g, Clay.box(.42, h + band + .01, .56, .001, .12), stone, x, (h + band) / 2, s * (D / 2 + .36)));
      lamp(g, CORE - .34, h, 2, coreX + .09, h / 2, s * (D / 2 + .02), s > 0 ? 0 : Math.PI);
    });
    if (band) add(g, Clay.box(W + OUT * 2, band, D + OUT * 2, .11, .5), white(band), 0, h + band / 2, 0);
  }

  BLOCK.forEach((b, year) => {
    const items = list.filter((p) => p.year === year);
    if (year) items.sort((p, q) => !!q.img - !!p.img);
    const per = (b.front + b.side) * 2, count = Math.ceil(items.length / per), floor = b.h + b.band, start = top;
    const spots = Array.from({ length: per }, (_, i) => place(b, i));
    const bars = Clay.merge([
      ...spots.map(([x, z, ry, gap]) => [Clay.box(.05, b.h, .1, .01), [x - Math.cos(ry) * gap / 2, b.h / 2, z + Math.sin(ry) * gap / 2], [0, ry, 0]]),
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [Clay.box(.1, b.h, .1, .01, .04), [x * W / 2, b.h / 2, z * D / 2]]),
    ]);
    for (let f = 0; f < count; f++) {
      const g = new THREE.Group(), last = year === 2 && f === count - 1;
      g.position.y = top;
      tower.add(g);
      shell(g, b.h, last ? 0 : b.band, bars);
      spots.forEach(([x, z, ry, gap], i) => {
        const p = items[f * per + i], w = new THREE.Group();
        w.position.set(x, b.h / 2, z);
        w.rotation.y = ry;
        g.add(w);
        if (!p) { add(w, Clay.box(gap - .05, b.h, .1, .02), stone, 0, 0, 0); return; }
        const glass = new THREE.Mesh(pane, glassMat(p, gap - .05, b.h, b.bars));
        glass.scale.set(gap - .05, b.h, 1);
        glass.position.z = .02;
        w.add(glass);
        glass.userData = { p, order: 0, y: top, warm: .85 + Math.random() * .3, hover: 0, show: 0 };
        panes.push(glass);
        // 창보다 넓은 선택 영역
        const hit = new THREE.Mesh(pane, hitMat);
        hit.scale.set(gap, floor, 1);
        hit.position.set(0, b.band / 2, OUT + .02);
        hit.userData.glass = glass;
        w.add(hit);
      });
      if (last) {
        // 두꺼운 지붕과 파란 옥상 바닥
        const rw = W + OUT * 2 + .3, rd = D + OUT * 2 + .3;
        add(g, Clay.rim(rw, 1.4, rd, .85, .2, 1), white(1.4), 0, b.h + .7, 0);
        add(g, Clay.box(rw - 1.5, .5, rd - 1.5, .02, .3), pool, 0, b.h + .55, 0);
      }
      floors.push({ g, y: top });
      top += floor;
    }
    mark.push({ y: (start + top) / 2, h: top - start });
  });
  panes.forEach((m) => { m.userData.order = m.userData.y / top * .75 + Math.random() * .25; });

  // 1층 로비
  const base = new THREE.Group(), tall = LOBBY - .5;
  base.position.y = GROUND;
  tower.add(base);
  shell(base, tall, .5);
  lamp(base, RUN, tall, 10, RUN / 2 - W / 2, tall / 2, D / 2 + .02);
  lamp(base, RUN, tall, 10, RUN / 2 - W / 2, tall / 2, -D / 2 - .02, Math.PI);
  [1, -1].forEach((s) => lamp(base, D, tall, 7, s * (W / 2 + .02), tall / 2, 0, s * Math.PI / 2));
  add(base, Clay.box(W + .5, .16, D + .5, .04, .3), stone, 0, .04, 0);

  // 현관: 높이가 다른 흰 벽 두 장과 지붕
  const ball = new THREE.SphereGeometry(1, 24, 18);
  const porch = new THREE.Group();
  porch.position.set(coreX, GROUND, D / 2);
  tower.add(porch);
  add(porch, Clay.box(.5, 3.5, 1.3, .1, .14), white(3.5), -.98, 1.75, .72);
  add(porch, Clay.box(.5, 2.7, 1.3, .1, .14), white(2.7), 1.02, 1.35, .72);
  add(porch, Clay.box(1.7, .5, 1.5, .1, .14), white(.5), .02, 1.8, .74);
  lamp(porch, 1.46, 1.44, 2, .02, .84, .94);
  [-.12, .16].forEach((x) => add(porch, Clay.box(.05, .5, .06, .02), copper, x, .75, .98));
  add(porch, Clay.box(2.7, .14, 1.1, .05, .16), stone, 0, .06, 1.35);
  const sign = document.createElement('canvas');
  sign.width = 512; sign.height = 128;
  const signMap = new THREE.CanvasTexture(sign);
  signMap.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.64, .41), new THREE.MeshBasicMaterial({ map: signMap, transparent: true, toneMapped: false }));
  board.position.set(.02, 1.8, 1.5);
  porch.add(board);
  document.fonts.load('80px Jua', 'Project Building').then(() => {
    const c = sign.getContext('2d');
    c.font = '66px Jua';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#c4714a';
    c.fillText('Project Building', 256, 68, 490);
    signMap.needsUpdate = true;
  });

  // 잔디 받침
  add(tower, Clay.box(18.6, .9, 14.4, .34, 2.8), Clay.mat(0x8d86b4), 0, -.36, .5);
  add(tower, Clay.box(17, .34, 12.8, .12, 2.3), Clay.mat(0x9bd257), 0, GROUND - .17, .5);
  [5.4, 6.1].forEach((z, i) => add(tower, Clay.box(1.1, .1, .5, .05, .24), cream, coreX + (i % 2 ? .1 : -.1), GROUND, z));

  // 잔디 그림자가 질 자리
  const dots = [];
  const spot = (x, z, r) => dots.push(new THREE.Vector3(x, z, r));

  // 잎이 통통한 화분
  const leaf = new THREE.SphereGeometry(1, 16, 14);
  {
    const p = leaf.attributes.position, col = [], low = new THREE.Color(0x3f9a45), tip = new THREE.Color(0xc4ee5c), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1) / 2, k = 1 - t * t * .72;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
      p.setY(i, p.getY(i) + 1);
      c.copy(low).lerp(tip, t);
      col.push(c.r, c.g, c.b);
    }
    leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    leaf.computeVertexNormals();
  }
  const bush = Clay.merge([
    [leaf, [0, 0, 0], [0, 0, 0], [.26, .72, .16]],
    [leaf, [.12, 0, .04], [.1, .3, -.62], [.22, .56, .14]],
    [leaf, [-.12, 0, .04], [.1, -.3, .62], [.22, .56, .14]],
    [leaf, [.05, 0, .12], [.6, .2, -.2], [.2, .44, .13]],
    [leaf, [-.05, 0, -.12], [-.6, .2, .2], [.2, .5, .13]],
  ]);
  const bushMat = Clay.mat(0xffffff, { vertexColors: true, roughness: .4 });
  [[-7, 4.6, 1.15], [-6.1, 5.6, .8], [7, 4.4, 1.2], [6, 5.7, .75], [-7.4, -2.4, 1.1], [7.3, -1.6, 1], [-3.6, 4, .5], [2.5, 4, .5]].forEach(([x, z, s], i) => {
    const m = add(tower, bush, bushMat, x, GROUND, z);
    m.scale.setScalar(s);
    m.rotation.y = i * 1.3;
    spot(x, z, .85 * s);
  });

  // 동글동글한 나무
  const crown = Clay.merge([[ball, [0, 0, 0], [0, 0, 0], [.95, .9, .95]], [ball, [.55, -.3, .25], [0, 0, 0], [.6, .55, .6]], [ball, [-.5, -.25, .3], [0, 0, 0], [.62, .58, .62]], [ball, [.05, .5, -.1], [0, 0, 0], [.62, .6, .62]]]);
  const greens = [Clay.mat(0x5fb85a), Clay.mat(0x86cc52), Clay.mat(0xf6a1b8)];
  [[-3.4, -4.6, 1.1], [6.8, 1.4, 1], [-5.2, -4.4, 1.2], [5.8, -4.2, 1.25], [.6, -4.7, .95]].forEach(([x, z, s], i) => {
    add(tower, new THREE.CapsuleGeometry(.12 * s, 1.1 * s, 4, 12), wood, x, GROUND + .6 * s, z);
    add(tower, crown, greens[i % 3], x, GROUND + 1.9 * s, z).scale.setScalar(s);
    spot(x, z, 1.1 * s);
  });

  // 가로등
  const bulbs = [];
  [[-5.4, 4.7], [1.7, 5]].forEach(([x, z]) => {
    add(tower, new THREE.CapsuleGeometry(.06, 1.7, 4, 12), Clay.mat(0x6a6494), x, GROUND + .9, z);
    add(tower, Clay.box(.5, .12, .5, .05, .24), Clay.mat(0x6a6494), x, GROUND + 2.2, z);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 16), new THREE.MeshBasicMaterial({ toneMapped: false }));
    b.position.set(x, GROUND + 2, z);
    tower.add(b);
    bulbs.push(b);
    spot(x, z, .4);
  });
  tower.add(window.Contact(16.6, 12.4, .5, GROUND + .012, [[0, 0, W / 2 + .2, D / 2 + .2], [coreX, D / 2 + 1, 1.3, .9]], dots));

  // 산책하는 사람
  const people = [0xf4767f, 0x5b8def, 0xffc04f, 0x7a6ad8, 0x4fb7a0].map((c, i) => {
    const g = new THREE.Group();
    add(g, new THREE.CapsuleGeometry(.15, .26, 6, 14), Clay.mat(c), 0, .28, 0);
    add(g, new THREE.SphereGeometry(.15, 18, 14), Clay.mat(0xffd9b8), 0, .66, 0);
    add(g, new THREE.SphereGeometry(.162, 18, 14, 0, Math.PI * 2, 0, Math.PI * .5), Clay.mat(i % 2 ? 0x4a3040 : 0x7a4a2e), 0, .68, -.01);
    g.userData = { a: i * 1.31 + .6, v: (i % 2 ? 1 : -1) * (.05 + i * .008) };
    tower.add(g);
    return g;
  });
  function walk(t) {
    people.forEach((g) => {
      const { a, v } = g.userData, k = a + t * v;
      g.position.set(Math.cos(k) * 7.3, GROUND + Math.abs(Math.sin(t * 5 + a * 9)) * .06, .6 + Math.sin(k) * 5);
      g.rotation.z = Math.sin(t * 5 + a * 9) * .06;
    });
  }
  walk(0);

  // 구름
  const puff = Clay.merge([[ball, [0, 0, 0], [0, 0, 0], [1, .8, .8]], [ball, [1, -.15, .1], [0, 0, 0], [.75, .6, .65]], [ball, [-1, -.2, 0], [0, 0, 0], [.7, .55, .6]], [ball, [.35, .42, -.1], [0, 0, 0], [.62, .55, .55]]]);
  const cloudMat = Clay.mat(0xffffff, { roughness: .9 });
  const clouds = [[-3.8, 6.4, -8, 1], [11, 17, -6, 1.3], [9, 7.4, -6, .85], [-9.4, 17, -6, 1]].map(([x, y, z, s]) => {
    const m = add(scene, puff, cloudMat, x, y, z);
    m.scale.setScalar(s);
    m.castShadow = false;
    m.userData.x = x;
    return m;
  });

  // 낮과 밤
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const GLASS = {
    open: [new THREE.Color(0x7fa9d2), new THREE.Color(0xffc873)],
    shut: [new THREE.Color(0x4a6590), new THREE.Color(0x3a3266)],
  };
  const state = { night: 0, dark: false, work: false, scroll: 0, yaw: 0, spin: 0, wake: 1, zoom: 1 };
  const DARK = new THREE.Color(0x0b0a1c), OFF = new THREE.Color(0x110f26);
  // 인트로에서 창문마다 불이 켜지는 정도
  const lit = (m) => m.material.userData.on.value = state.wake < 1 ? smooth(0, .07, state.wake - m.userData.turn * .92) : 1;
  let dirty = true;

  function light() {
    const n = state.night, w = state.wake, up = smooth(.1, 1, w);
    air.top.copy(mix(0x9ed3f1, 0x1f1c4e, n)).lerp(DARK, 1 - up);
    air.low.copy(mix(0xe0f3fb, 0x53468f, n)).lerp(DARK, 1 - up);
    sky.color.copy(mix(0xffffff, 0xcfc4ff, n));
    sky.groundColor.copy(mix(0xffcfa6, 0x6a4a9a, n));
    sky.intensity = (.9 + n * .1) * up;
    sun.color.copy(n < .5 ? mix(0xfff1dc, 0xff9a5c, n * 2) : mix(0xff9a5c, 0xe3d6ff, n * 2 - 1));
    sun.intensity = (2.1 - n * 1.1) * up;
    sun.position.set(14 + n * 6, 26 - n * 10, 18 - n * 4);
    rim.intensity = (.9 - n * .3) * up;
    Clay.mats.forEach((m) => { m.envMapIntensity = (.45 - n * .2) * (.08 + .92 * up); });
    walls.forEach(([m, day, night]) => m.color.copy(day).lerp(night, n));
    const street = smooth(.45, .7, n) * smooth(.75, 1, w);
    lamps.forEach((l) => { l.intensity = street * 8; });
    lobby.forEach((m) => { m.material.color.copy(GLASS.open[0]).lerp(GLASS.open[1], smooth(.45, .7, n)).lerp(OFF, 1 - lit(m)); m.material.userData.day.value = 1 - n; m.material.userData.spread.value = glow ? smooth(.45, .7, n) * lit(m) : 0; });
    bulbs.forEach((m) => { m.material.color.set(0xfff6e0).lerp(new THREE.Color(0xffd27a), street).lerp(OFF, 1 - smooth(.75, 1, w)); });
    panes.forEach((m) => {
      const { p, order, warm, hover, show } = m.userData;
      const [day, dark] = GLASS[p.open ? 'open' : 'shut'];
      const on = smooth(order * .55 + .3, order * .55 + .42, n);
      m.material.color.copy(day).lerp(dark, on);
      if (p.open) m.material.color.multiplyScalar(1 + (warm - 1) * on);
      const u = m.material.userData;
      u.day.value = 1 - on;
      u.spread.value = glow && p.open && !m.material.transparent ? on * lit(m) : 0;
      if (p.img) {
        u.show.value = Math.max(show, hover);
        u.tint.value = .9 + n * .1;
      } else if (hover) m.material.color.lerp(new THREE.Color(0xffffff), hover * .6);
      if (w < 1) m.material.color.lerp(OFF, 1 - lit(m));
    });
  }

  // 블라인드: 도착한 층만 연다
  const opened = [false, false, false];
  function blinds() {
    const now = Math.round(state.scroll) - 1, stay = Math.abs(target() - state.scroll) < .25;
    opened.forEach((was, year) => {
      const on = state.work && year === now && (was || stay);
      if (on === was) return;
      opened[year] = on;
      panes.forEach((m) => {
        if (m.userData.p.year !== year || !m.userData.p.img) return;
        gsap.killTweensOf(m.userData, 'show');
        gsap.to(m.userData, { show: on ? 1 : 0, duration: still ? 0 : on ? .7 : .4, delay: still ? 0 : Math.random() * (on ? .9 : .3), ease: 'power2.inOut', onUpdate: () => { dirty = true; } });
      });
    });
  }

  // 밤: 블라인드를 내리고 불을 켠 다음 다시 올린다
  const sunBtn = document.querySelector('.sun');
  let wait;
  function setNight(on, sec = 2.4) {
    const hold = on && state.work && !still ? .7 : 0;
    if (wait) wait.kill();
    state.dark = on;
    state.work = !on;
    if (on) wait = gsap.delayedCall(still ? 0 : hold + sec + .5, () => { state.work = true; });
    gsap.to(state, { night: on ? 1 : 0, duration: still ? 0 : sec, delay: hold, ease: 'power1.inOut', onUpdate: () => { dirty = true; }, overwrite: 'auto' });
    const ink = () => document.body.classList.toggle('night', state.dark);
    if (still || !sec) ink();
    else gsap.delayedCall(hold + sec * .4, ink);
    sessionStorage.sky = on ? 'night' : 'day';
    sunBtn.classList.toggle('dark', on);
    sunBtn.title = on ? '낮으로 보기' : '밤으로 보기';
    sunBtn.setAttribute('aria-label', sunBtn.title);
  }
  sunBtn.onclick = () => setNight(!state.dark);
  addEventListener('pageshow', (e) => { if (e.persisted && state.dark !== (sessionStorage.sky !== 'day')) setNight(!state.dark, 0); });

  // 카메라: [바라보는 높이, 보이는 높이, 방향, 올려다보는 정도]
  const VIEW = [
    [top * .5, top * 1.55, -.62, .36],
    [mark[0].y - .3, 13.4, .4, .22],
    [mark[1].y, 13.2, -.4, .2],
    [mark[2].y, 12.7, .34, .24],
  ];
  const lerp = (a, b, t) => a + (b - a) * t;
  const eye = new THREE.Vector3();
  function aim() {
    const s = Math.min(VIEW.length - 1.001, Math.max(0, state.scroll)), i = Math.floor(s), t = smooth(0, 1, s - i);
    const v = VIEW[i].map((a, k) => lerp(a, VIEW[i + 1][k], t));
    const wide = mobile() ? 16 / camera.aspect : 15.5 / camera.aspect / .68;
    let dist = Math.max(v[1], wide * (v[1] < top ? .8 : 1)) / 2 / Math.tan(camera.fov * Math.PI / 360) + 3;
    let a = v[2] + state.yaw, up = v[3], k = 1;
    const at = new THREE.Vector3(0, v[0], 0);
    if (state.zoom < 1) {
      const near = Math.max(2.6, 3.05 / camera.aspect) / 2 / Math.tan(camera.fov * Math.PI / 360), far = dist;
      dist = near * (far / near) ** state.zoom;
      k = (dist - near) / (far - near);
      at.lerp(eye, 1 - k);
      a = lerp(-.1, a, state.zoom);
      up = lerp(.02, up, state.zoom);
    }
    lens(k);
    camera.position.set(at.x + Math.sin(a) * dist, at.y + dist * up, at.z + Math.cos(a) * dist);
    camera.lookAt(at);
  }

  // 장면을 글 옆으로 비켜 놓는 정도
  function lens(k) {
    const [w, h] = seen;
    if (mobile()) camera.setViewOffset(w, h, 0, h * .17 * k, w, h);
    else camera.setViewOffset(w, h, -w * .145 * k, 0, w, h);
  }
  let seen = [];
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === seen[0] && h === seen[1]) return;
    seen = [w, h];
    renderer.setSize(w, h, false);
    if (glow) glow.size();
    camera.aspect = w / h;
    dirty = true;
  }

  // 스크롤과 엘리베이터
  const secs = [...document.querySelectorAll('.floor')], btns = [...document.querySelectorAll('.lift button')], car = document.querySelector('.car');
  const target = () => scrollY / (document.documentElement.scrollHeight - innerHeight) * (secs.length - 1);
  btns.forEach((b) => { b.onclick = () => scrollTo({ top: b.dataset.go / (secs.length - 1) * (document.documentElement.scrollHeight - innerHeight), behavior: still ? 'auto' : 'smooth' }); });
  document.querySelector('.total').textContent = list.length;
  secs.forEach((s) => {
    if (!s.dataset.year) return;
    const all = list.filter((p) => p.year === +s.dataset.year), open = all.filter((p) => p.open).length;
    s.querySelector('.num').textContent = open === all.length ? `${open}채 모두 열려 있습니다.` : `${all.length}채, 그중 ${open}채가 열려 있습니다.`;
  });

  const pin = window.Pin(secs);

  // 돌리기, 창문 고르기
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let drag = null, over = null;
  const pick = (e) => {
    mouse.set(e.clientX / canvas.clientWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(tower.children, true)[0];
    return hit ? hit.object.userData.glass || null : null;
  };
  const hoverTo = (m) => {
    if (m === over) return;
    [over, m].forEach((o, i) => o && gsap.to(o.userData, { hover: i, duration: .2, onUpdate: () => { dirty = true; } }));
    over = m;
    canvas.classList.toggle('point', !!m);
  };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, sx: e.clientX, sy: e.clientY, yaw: state.yaw }; canvas.classList.add('grab'); });
  addEventListener('pointermove', (e) => {
    if (drag) { state.spin = (e.clientX - drag.x) * -.005; state.yaw += state.spin; drag.x = e.clientX; Tip.hide(); return; }
    if (e.target !== canvas) { hoverTo(null); Tip.hide(); return; }
    const m = pick(e);
    hoverTo(m);
    if (m) Tip.show(e.clientX, e.clientY, m.userData.p.name, `${m.userData.p.date}, ${m.userData.p.open ? '열려 있음' : '문 닫음'}`);
    else Tip.hide();
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const click = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5;
    drag = null;
    canvas.classList.remove('grab');
    const m = click && pick(e);
    if (!m) return;
    const c = [[-.5, 0], [.5, 0]].map(([x, y]) => m.localToWorld(new THREE.Vector3(x, y, 0)).project(camera));
    const [l, r] = c.map((v) => ({ x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }));
    Viewer.open(m.userData.p, { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, w: Math.max(20, Math.abs(r.x - l.x)) });
    tap.done();
  });
  addEventListener('scroll', () => { hoverTo(null); Tip.hide(); }, { passive: true });
  addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('grab'); });

  // 안내: 도착한 층에서 잘 보이는 창문 하나를 짚는다
  window.Cue('스크롤해서 올라가기', () => btns.find((b) => b.dataset.go === '1').click());
  const tap = window.Tap('창문을 눌러 보세요'), at = new THREE.Vector3(), face = new THREE.Vector3();
  let best = null;
  function point() {
    const year = opened.indexOf(true);
    if (year < 0 || drag || Math.abs(target() - state.scroll) > .03) best = null;
    else if (!best) {
      let min = 9;
      panes.forEach((m) => {
        if (m.userData.p.year !== year || !m.userData.p.img) return;
        m.getWorldPosition(at);
        if (m.getWorldDirection(face).dot(camera.position.clone().sub(at).normalize()) < .6) return;
        at.project(camera);
        const d = Math.hypot(at.x - (mobile() ? 0 : .3), at.y - (mobile() ? .4 : 0));
        if (d < min) { min = d; best = m; }
      });
    }
    tap(over ? null : best, camera);
  }

  // 인트로: 불 켜진 창문 하나에서 뒤로 빠지며 건물이 깨어난다
  function intro() {
    const glass = panes.filter((m) => m.userData.p.year === 2)[1], cell = glass.parent, core = cell.parent.userData.core;
    room = window.Room(glass.scale.x, glass.scale.y, bulb);
    cell.add(room.root);
    core.visible = false;
    glass.material.transparent = true;
    glass.material.opacity = 0;
    const loaded = new Promise((ok) => { THREE.DefaultLoadingManager.onLoad = ok; setTimeout(ok, 3000); });
    scene.updateMatrixWorld(true);
    glass.getWorldPosition(eye);

    // 가까운 창문부터 켜지는 순서
    const p = new THREE.Vector3();
    [...panes, ...lobby].map((m) => [m, m.getWorldPosition(p).distanceTo(eye) + Math.random() * 3.5]).sort((a, b) => a[1] - b[1])
      .forEach(([m], i, all) => { m.userData.turn = Math.sqrt(i / all.length); });
    Object.assign(state, { wake: 0, zoom: 0, look: 0, power: 0 });

    const skip = document.createElement('button');
    skip.className = 'skip';
    skip.type = 'button';
    skip.textContent = '건너뛰기';
    document.body.append(skip);
    const draw = () => { dirty = true; };
    const tl = gsap.timeline({ delay: .25, onUpdate: draw });
    const on = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
    const fast = (e) => {
      if (e.type === 'wheel' || e.type === 'touchmove') e.preventDefault();
      if (tl.time() > .1) tl.timeScale(5);
    };
    on.forEach((n) => addEventListener(n, fast, { passive: false }));

    // 작업 이미지를 다 받은 뒤 뒤로 빠진다
    tl.addPause(1.25, () => loaded.then(() => tl.play()))
      .to(state, { keyframes: { power: [0, .8, .15, 1, .6, 1] }, duration: .6, ease: 'none' }, 0)
      .to(state, { look: 1, duration: .45, ease: 'power2.inOut' }, .8)
      .to(state, { zoom: 1, duration: 3.6, ease: 'power1.inOut' }, 1.3)
      .to(state, { look: 0, duration: .5, ease: 'power2.inOut' }, 2.1)
      .to(state, { wake: 1, duration: 2.7, ease: 'none' }, 1.8)
      .to(skip, { opacity: 0, duration: .3 }, 3.3)
      .to(glass.material, { opacity: 1, duration: .5 }, 3.7)
      .add(() => {
        on.forEach((n) => removeEventListener(n, fast));
        skip.remove();
        root.classList.replace('intro', 'intro_end');
        gsap.delayedCall(1, () => root.classList.remove('intro_end'));
      }, 4.3)
      .add(() => {
        core.visible = true;
        glass.material.transparent = false;
        glass.material.needsUpdate = true;
        dirty = true;
        room.power(0);
        scene.add(bulb);
        cell.remove(room.root);
        room.root.traverse((m) => m.geometry?.dispose());
        room = null;
      });
  }

  // 시작: 다른 탭에서 돌아오면 보던 하늘 그대로
  state.scroll = target();
  const first = root.classList.contains('intro') && !still && state.scroll < .3;
  setNight(first || sessionStorage.sky !== 'day', 0);
  if (first) intro();
  else root.classList.remove('intro');

  // 화면 주사율이 달라도 속도가 같게 지난 시간만큼 움직인다
  const draw = () => { if (glow) glow.render(scene, camera, smooth(.4, .8, state.night)); else renderer.render(scene, camera); };
  let old = -1, prev = performance.now();
  function frame() {
    requestAnimationFrame(frame);
    const time = performance.now(), step = Math.min(6, (time - prev) / 1000 * 60);
    prev = time;
    state.scroll += (target() - state.scroll) * (still ? 1 : 1 - .93 ** step);
    if (!drag) { state.spin *= .94 ** step; state.yaw += state.spin * step; if (Math.abs(target() - state.scroll) > .02) state.yaw *= .97 ** step; }
    const now = Math.round(state.scroll);
    car.style.transform = `translateY(${(secs.length - 1 - state.scroll) * 44}px)`;
    if (!root.classList.contains('intro')) pin(state.scroll, mobile() ? 0 : 60);
    if (now !== old) {
      old = now;
      btns.forEach((b) => b.classList.toggle('on', +b.dataset.go === now));
    }
    blinds();
    if (dirty) { dirty = false; light(); }
    if (!still) {
      const t = performance.now() / 1000;
      walk(t);
      if (room) { room.pose(t, state.look); room.power(state.power); }
      clouds.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(t * .12 + i * 2) * .9; });
    }
    aim();
    point();
    draw();
  }
  addEventListener('resize', size);
  size();
  light();
  if (room) {
    // 멈칫하지 않게 건물 전체를 미리 한 번 그려 둔다
    state.zoom = 1;
    aim();
    draw();
    state.zoom = 0;
  }
  frame();
})();
