// 인트로에서 보이는 창문 안쪽 방: 창 폭 w, 높이 h, 전등 light. 창은 z = 0
window.Room = (w, h, light) => {
  const root = new THREE.Group(), DEEP = 1.7;
  const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], size = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    typeof size === 'number' ? m.scale.setScalar(size) : m.scale.set(...size);
    parent.add(m);
    return m;
  };
  const ball = new THREE.SphereGeometry(1, 24, 18);
  const wall = Clay.mat(0xffc87c, { roughness: .9 }), wood = Clay.mat(0xe9a873), white = Clay.mat(0xffffff, { roughness: .45 }), green = Clay.mat(0x5fb85a);

  // 벽과 바닥
  root.position.y = -h / 2;
  add(root, Clay.box(w + .1, h, .06, .01), wall, [0, h / 2, -DEEP]);
  [-1, 1].forEach((s) => add(root, Clay.box(.06, h, DEEP, .01), wall, [s * w / 2, h / 2, -DEEP / 2]));
  add(root, Clay.box(w + .1, .06, DEEP, .01), wood, [0, 0, -DEEP / 2]);
  add(root, Clay.box(w + .1, .06, DEEP, .01), wall, [0, h, -DEEP / 2]);

  // 벽에 붙인 작업 화면
  const loader = new THREE.TextureLoader(), blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  window.PROJECTS.filter((p) => p.img && p.year === 1).slice(0, 4).forEach((p, i) => {
    const x = .52 + i % 2 * .42, y = i < 2 ? 1.06 : .8;
    const paper = Clay.mat(0xffffff, { map: blank, roughness: .8 });
    loader.load(`../common/shot/s/${p.img}.jpg`, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      paper.map = map;
    });
    add(root, Clay.box(.38, .21, .03, .012), white, [x, y, -DEEP + .05]);
    add(root, new THREE.PlaneGeometry(.34, .17), paper, [x, y, -DEEP + .068]);
  });

  // 책상과 사람: 캐릭터 치수로 만들고 줄인다
  const work = new THREE.Group();
  work.position.set(-.42, .03, -1.06);
  work.rotation.y = -2.2;
  work.scale.setScalar(.36);
  root.add(work);
  const me = window.Me();
  work.add(me.root);
  add(work, Clay.box(3.2, .22, 1.6, .1, .3), wood, [0, 1.7, -1.5]);
  [[-1.3, -2], [1.3, -2], [-1.3, -1], [1.3, -1]].forEach(([x, z]) => add(work, new THREE.CapsuleGeometry(.1, 1.3, 6, 14), wood, [x, .86, z]));
  add(work, Clay.box(1.4, .08, .9, .035, .1), white, [0, 1.86, -1.25]);
  add(work, Clay.box(1.4, .08, .95, .035, .1), white, [0, 2.3, -1.82], [Math.PI / 2 - .25, 0, 0]);
  add(work, new THREE.PlaneGeometry(1.24, .76), new THREE.MeshBasicMaterial({ color: 0xcfe8ff }), [0, 2.31, -1.77], [-.25, 0, 0]);
  const duck = window.Duck(.27);
  duck.root.position.set(-1.2, 1.86, -1.95);
  duck.root.rotation.y = -.9;
  work.add(duck.root);

  // 화분
  add(root, new THREE.CylinderGeometry(.14, .11, .24, 24), white, [1.05, .15, -1.2]);
  [[0, .42, 0, .17], [.12, .56, .02, .13], [-.12, .58, 0, .14], [.02, .72, 0, .12]].forEach(([x, y, z, s]) => add(root, ball, green, [1.05 + x, y, -1.2 + z], [0, 0, 0], s));

  // 천장 등
  const glow = new THREE.MeshBasicMaterial({ toneMapped: false });
  add(root, new THREE.CylinderGeometry(.008, .008, .2, 8), white, [.2, h - .1, -.85]);
  add(root, new THREE.CylinderGeometry(.05, .17, .13, 28, 1, true), Clay.mat(0xffc93f, { side: THREE.DoubleSide }), [.2, h - .25, -.85]);
  add(root, ball, glow, [.2, h - .3, -.85], [0, 0, 0], .06);
  light.position.set(.05, h - .5, -.12);
  root.add(light);

  return {
    root, me,
    power(v) {
      light.intensity = v * 3.4;
      glow.color.set(0x2a2018).lerp(new THREE.Color(0xfff0c8), v);
    },
    pose(t, look) {
      me.arms.forEach((g, i) => g.rotation.set(1.5 + Math.sin(t * 13 + i * 2) * .07, 0, (i ? 1 : -1) * -.16));
      me.head.rotation.set(-.08 * (1 - look) + Math.sin(t * 1.7) * .02, look * -.75, look * .1);
      me.mood(t, look > .4);
    },
  };
};
