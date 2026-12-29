// 의자에 앉은 캐릭터: 앞이 -z
window.Me = () => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ball = new THREE.SphereGeometry(1, 32, 24);
  const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 8, 20);
  const root = new THREE.Group(), head = new THREE.Group();
  const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], size = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    typeof size === 'number' ? m.scale.setScalar(size) : m.scale.set(...size);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const skin = Clay.mat(0xffdcc2), hair = Clay.mat(0x231d22, { roughness: .36 }), black = Clay.mat(0x1f1d24, { roughness: .7 });
  const knit = Clay.mat(0xa4d2f4, { roughness: .8 }), rib = Clay.mat(0x86bde6, { roughness: .8 }), white = Clay.mat(0xffffff), yellow = Clay.mat(0xffc93f), dark = Clay.mat(0x2b2558, { roughness: .4 });
  const blush = Clay.mat(0xffaaa2), lip = Clay.mat(0xe8604f, { roughness: .3 });

  // 의자
  add(root, new THREE.CylinderGeometry(.6, .66, .12, 32), dark, [0, .17, 0]);
  add(root, pill(.09, .6), dark, [0, .55, 0]);
  add(root, Clay.box(1.4, .26, 1.3, .12, .45), yellow, [0, 1, 0]);
  add(root, Clay.box(1.25, .24, .78, .11, .36), yellow, [0, 1.52, .66], [Math.PI / 2 + .08, 0, 0]);

  // 검정 바지와 신발
  add(root, ball, black, [0, 1.3, 0], [0, 0, 0], [.43, .24, .4]);
  [-.2, .2].forEach((x) => {
    add(root, pill(.18, .44), black, [x, 1.27, -.4], [Math.PI / 2, 0, 0]);
    add(root, pill(.155, .5), black, [x, .92, -.72]);
    add(root, ball, white, [x, .5, -.8], [0, 0, 0], [.17, .13, .25]);
  });

  // 가디건: [반지름, 높이]
  const LINE = [[.36, 1.3], [.45, 1.33], [.46, 1.44], [.43, 1.62], [.41, 1.85], [.38, 2.02], [.31, 2.17], [.21, 2.28], [0, 2.33]];
  const side = new THREE.CatmullRomCurve3(LINE.map(([r, y]) => V(r, y, 0))).getPoints(48);
  add(root, new THREE.LatheGeometry(side.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 48), knit);
  const wide = (y) => side.reduce((a, b) => Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a).x;
  const chest = (x, y, up) => { const r = wide(y) + up; return V(x, y, -Math.sqrt(Math.max(0, r * r - x * x))); };
  const line = (pts, r, mat) => add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 10), mat);
  add(root, new THREE.TorusGeometry(.445, .05, 12, 48), rib, [0, 1.36, 0], [Math.PI / 2, 0, 0]);
  const deep = 1.82, high = 2.25, open = (y) => (y - deep) / (high - deep) * .2;
  {
    const pos = [], idx = [];
    for (let i = 0; i <= 14; i++) for (let k = 0; k <= 8; k++) {
      const y = deep + (high - deep) * i / 14;
      pos.push(...chest(open(y) * (k / 4 - 1), y, .012));
      if (i && k) { const a = i * 9 + k; idx.push(a, a - 1, a - 10, a, a - 10, a - 9); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(root, g, Clay.mat(0xffffff, { side: THREE.DoubleSide }));
  }
  const ys = [0, .25, .5, .75, 1];
  [-1, 1].forEach((s) => line(ys.map((k) => { const y = deep + (high - deep) * k; return chest(s * open(y), y, .012); }), .032, rib));
  line(ys.map((k) => chest(0, 1.36 + (deep - 1.36) * k, .004)), .034, rib);
  [1.48, 1.62, 1.76].forEach((y) => add(root, ball, white, chest(0, y, .034).toArray(), [0, 0, 0], .03));

  // 얼굴
  head.position.y = 2.72;
  root.add(head);
  add(root, pill(.13, .2), skin, [0, 2.28, 0]);
  add(head, ball, skin, [0, 0, 0], [0, 0, 0], .5);
  [-1, 1].forEach((s) => {
    add(head, ball, dark, [s * .165, -.03, -.468], [0, 0, 0], [.05, .062, .04]);
    add(head, ball, white, [s * .165 - .016, -.008, -.506], [0, 0, 0], .014).castShadow = false;
    add(head, ball, blush, [s * .275, -.15, -.395], [0, 0, 0], [.075, .045, .04]);
    add(head, pill(.009, .045), dark, [s * .222, .008, -.45], [0, 0, s * -1.05]);
  });
  add(head, new THREE.TorusGeometry(.062, .0145, 10, 24, Math.PI * .8), lip, [0, -.14, -.482], [.2, 0, Math.PI * 1.1]);

  // 머리: 가르마에서 내려와 끝이 밖으로 뻗는 가닥
  function lock(pts, w, h) {
    const curve = new THREE.CatmullRomCurve3(pts), N = 30, M = 12, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPoint(t), go = curve.getTangent(t);
      const x = V().crossVectors(go, V(c.x, Math.max(0, c.y), c.z).normalize()).normalize(), y = V().crossVectors(x, go);
      const f = t < .4 ? Math.max(.01, Math.sin((t / .4) ** .45 * Math.PI / 2)) : Math.max(.01, (1 - ((t - .4) / .6) ** 2.6) ** .7);
      for (let k = 0; k < M; k++) {
        const a = k / M * Math.PI * 2;
        pos.push(...c.clone().addScaledVector(x, Math.cos(a) * w * f).addScaledVector(y, Math.sin(a) * h * Math.sqrt(f)));
        if (i) { const p = (i - 1) * M, q = i * M, n = (k + 1) % M; idx.push(p + k, q + k, p + n, q + k, q + n, p + n); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const RAD = Math.PI / 180;
  const top = (turn, down, r) => V(r * Math.sin(down * RAD) * Math.sin(turn * RAD), r * Math.cos(down * RAD), -r * Math.sin(down * RAD) * Math.cos(turn * RAD));
  const fall = (turn, y, r) => V(r * Math.sin(turn * RAD), y, -r * Math.cos(turn * RAD));
  // [방향, 길이, 끝이 뻗는 정도, 폭]
  const LOCKS = [[86, -.62, .76, .2], [106, -.8, .72, .2], [128, -.86, .69, .21], [150, -.9, .67, .21], [170, -.92, .66, .2], [98, -.4, .7, .17], [130, -.5, .7, .19], [162, -.55, .69, .19]];
  const parts = [];
  [-1, 1].forEach((s) => {
    parts.push([lock([V(s * .03, .515, -.12), top(s * 26, 42, .535), top(s * 47, 66, .555), top(s * 62, 92, .565), fall(s * 66, -.26, .555), fall(s * 62, -.46, .54), fall(s * 68, -.7, .64)], .165, .075)]);
    LOCKS.forEach(([turn, y, out, w], i) => {
      const r = i > 4 ? .6 : .57;
      parts.push([lock([V(s * .02, .54, -.1 + turn / 900), top(s * turn * .8, 30, r - .01), top(s * turn, 62, r), top(s * turn, 92, r), fall(s * turn, y * .55, r - .01), fall(s * turn, y * .85, r - .02 + (out - r) * .3), fall(s * turn, y, out)], w, .07)]);
    });
  });
  add(head, Clay.merge(parts), hair);
  add(head, ball, hair, [0, .03, .06], [0, 0, 0], [.535, .53, .5]);
  add(head, ball, hair, [0, -.36, .2], [0, 0, 0], [.47, .5, .3]);

  // 팔
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * .4, 2, 0);
    root.add(g);
    add(g, pill(.125, .46), knit, [0, -.29, 0]);
    add(g, new THREE.TorusGeometry(.105, .04, 10, 24), rib, [0, -.6, 0], [Math.PI / 2, 0, 0]);
    add(g, ball, skin, [0, -.73, 0], [0, 0, 0], .13);
    return g;
  });
  return { root, head, arms };
};
