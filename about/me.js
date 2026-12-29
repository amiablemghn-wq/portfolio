// 의자에 앉은 캐릭터: 앞이 -z
window.Me = () => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const RAD = Math.PI / 180;
  const ball = new THREE.SphereGeometry(1, 48, 36);
  const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 12, 28);
  const ease = (from, to, v) => { const k = Math.min(1, Math.max(0, (v - from) / (to - from))); return k * k * (3 - 2 * k); };
  // [반지름, 높이]를 아래에서 위로 적은 회전체
  const spin = (line) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(line.map(([r, y]) => V(r, y, 0))).getPoints(48).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 56);
  const root = new THREE.Group(), head = new THREE.Group();
  const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const add = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], size = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    typeof size === 'number' ? m.scale.setScalar(size) : m.scale.set(...size);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const matte = (color, opt) => Clay.mat(color, { roughness: .72, ...opt });
  const SKIN = '#ffd3b8';
  const skin = matte(SKIN), rosy = matte(0xffb298), knit = matte(0xa6d4f6), rib = matte(0x8ac1ea), black = matte(0x2d2a33), fold = matte(0x3d3945);
  const white = matte(0xffffff), cream = matte(0xfff1de), yellow = Clay.mat(0xffc93f), dark = Clay.mat(0x2b2558, { roughness: .4 });
  const hair = matte(0x4b3431, { roughness: .66, side: THREE.DoubleSide, vertexColors: true }), under = matte(0x3a2725, { roughness: .9 });

  // 의자
  add(root, new THREE.CylinderGeometry(.6, .66, .12, 32), dark, [0, .17, 0]);
  add(root, pill(.09, .6), dark, [0, .55, 0]);
  add(root, Clay.box(1.4, .26, 1.3, .12, .45), yellow, [0, 1, 0]);
  add(root, Clay.box(1.25, .24, .78, .11, .36), yellow, [0, 1.52, .68], [Math.PI / 2 + .08, 0, 0]);

  // 통통한 바지와 신발
  const leg = spin([[0, -.52], [.2, -.54], [.225, -.5], [.22, -.3], [.21, -.1], [.2, .06], [.13, .17], [0, .2]]);
  add(root, ball, black, [0, 1.33, .02], [0, 0, 0], [.43, .27, .4]);
  [-.23, .23].forEach((x) => {
    add(root, pill(.205, .36), black, [x, 1.3, -.34], [Math.PI / 2, 0, 0]);
    add(root, leg, black, [x, 1.3, -.64]);
    add(root, new THREE.TorusGeometry(.19, .055, 16, 40), fold, [x, .8, -.64], [Math.PI / 2, 0, 0]);
    add(root, pill(.13, .1), white, [x, .7, -.64]);
    const shoe = group(root, x, .56, -.72);
    add(shoe, Clay.box(.37, .13, .56, .06, .17), white, [0, -.08, 0]);
    add(shoe, ball, cream, [0, .02, -.02], [0, 0, 0], [.17, .16, .25]);
  });

  // 가디건: [반지름, 높이]
  const LINE = [[.36, 1.34], [.44, 1.36], [.475, 1.46], [.46, 1.64], [.42, 1.84], [.36, 2.02], [.27, 2.15], [.17, 2.22], [0, 2.25]];
  const side = new THREE.CatmullRomCurve3(LINE.map(([r, y]) => V(r, y, 0))).getPoints(48);
  add(root, spin(LINE), knit);
  const wide = (y) => side.reduce((a, b) => Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a).x;
  const chest = (x, y, up) => { const r = wide(y) + up; return V(x, y, -Math.sqrt(Math.max(0, r * r - x * x))); };
  const line = (pts, r, mat) => add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 14), mat);
  add(root, new THREE.TorusGeometry(.42, .055, 16, 56), rib, [0, 1.38, 0], [Math.PI / 2, 0, 0]);
  const deep = 1.84, high = 2.18, open = (y) => (y - deep) / (high - deep) * .18;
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
    add(root, g, matte(0xffffff, { side: THREE.DoubleSide }));
  }
  const ys = [0, .25, .5, .75, 1];
  [-1, 1].forEach((s) => line(ys.map((k) => { const y = deep + (high - deep) * k; return chest(s * open(y), y, .014); }), .04, rib));
  line(ys.map((k) => chest(0, 1.39 + (deep - 1.39) * k, .006)), .042, rib);
  [1.5, 1.64, 1.78].forEach((y) => add(root, ball, cream, chest(0, y, .048).toArray(), [0, 0, 0], [.04, .04, .022]));

  // 짧고 통통한 팔과 벙어리장갑 같은 손
  const sleeve = spin([[0, -.56], [.12, -.57], [.185, -.52], [.2, -.4], [.185, -.25], [.17, -.08], [.145, .06], [.09, .13], [0, .15]]);
  const arms = [-1, 1].map((s) => {
    const g = group(root, s * .38, 1.95, 0);
    add(g, sleeve, knit);
    add(g, new THREE.TorusGeometry(.1, .05, 14, 32), rib, [0, -.57, 0], [Math.PI / 2, 0, 0]);
    add(g, ball, skin, [0, -.72, 0], [0, 0, 0], [.115, .13, .09]);
    add(g, pill(.036, .05), skin, [-s * .1, -.69, -.01], [0, 0, -s * .7]);
    return g;
  });

  // 말랑한 상자 같은 얼굴
  const soft = (x, y, z, n) => (Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n) ** (-1 / n);
  const FACE = [.59, .5, .5], REACH = .68;
  const onFace = (x, y, z) => {
    const k = soft(x, y, z, 2.5), cheek = 1 + .05 * ease(.35, -.55, y * k);
    return V(x * k * FACE[0] * cheek, y * k * FACE[1], z * k * FACE[2] * (1 + .02 * ease(.2, -.5, y * k)));
  };

  // 얼굴 그림: 머리 단위 좌표에 그리고 앞에서 비춘다
  function paint(eyes, mouth) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), INK = '#33201e';
    c.width = c.height = 1024;
    x.setTransform(512 / REACH, 0, 0, -512 / REACH, 512, 512);
    x.lineCap = 'round';
    const oval = (px, py, rx, ry, fill) => { x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); };
    const curve = (pts, w, color) => { x.beginPath(); x.moveTo(pts[0], pts[1]); x.quadraticCurveTo(...pts.slice(2)); x.lineWidth = w; x.strokeStyle = color; x.stroke(); };
    x.fillStyle = SKIN;
    x.fillRect(-1, -1, 2, 2);
    [-1, 1].forEach((s) => {
      const g = x.createRadialGradient(s * .385, -.2, .03, s * .385, -.2, .115);
      g.addColorStop(0, 'rgba(255,128,112,.5)');
      g.addColorStop(.68, 'rgba(255,132,116,.4)');
      g.addColorStop(1, 'rgba(255,140,120,0)');
      x.fillStyle = g;
      x.fillRect(s * .385 - .13, -.33, .26, .26);
      if (eyes) {
        oval(s * .25, -.075, .062, .083, INK);
        curve([s * .295, -.02, s * .326, .002, s * .336, .022], .014, INK);
        oval(s * .25 - .02, -.042, .02, .024, '#fff');
        oval(s * .25 + .02, -.112, .009, .011, 'rgba(255,255,255,.75)');
      } else curve([s * .255 - .065, -.07, s * .255, -.125, s * .255 + .065, -.07], .024, INK);
      curve([s * .2, .083, s * .255, .108, s * .305, .08], .02, 'rgba(75,52,49,.8)');
    });
    if (mouth) {
      x.beginPath();
      x.moveTo(-.062, -.2);
      x.quadraticCurveTo(0, -.215, .062, -.2);
      x.bezierCurveTo(.058, -.31, -.058, -.31, -.062, -.2);
      x.closePath();
      x.save();
      x.clip();
      x.fillStyle = '#a23a3f';
      x.fillRect(-.2, -.4, .4, .3);
      oval(0, -.29, .045, .032, '#ff9a94');
      x.restore();
    } else curve([-.045, -.208, 0, -.25, .045, -.208], .016, '#a5443f');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const faces = { smile: paint(1, 0), hi: paint(1, 1), blink: paint(0, 0), laugh: paint(0, 1) };
  const face = matte(0xffffff, { map: faces.smile });
  head.position.y = 2.72;
  head.scale.setScalar(1.14);
  root.add(head);
  add(root, pill(.14, .16), skin, [0, 2.22, 0]);
  {
    const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const v = onFace(p.getX(i), p.getY(i), p.getZ(i));
      p.setXYZ(i, v.x, v.y, v.z);
      uv.setXY(i, v.z < .25 ? .5 - v.x / REACH / 2 : .5, v.z < .25 ? .5 + v.y / REACH / 2 : .97);
    }
    g.computeVertexNormals();
    add(head, g, face);
  }
  add(head, ball, matte(0xffb89c), [0, -.135, -.5], [0, 0, 0], [.042, .034, .034]).castShadow = false;
  // 큼직한 귀
  [-1, 1].forEach((s) => {
    const ear = group(head, s * .635, -.1, -.06);
    ear.rotation.set(0, s * .3, s * -.12);
    add(ear, ball, skin, [0, 0, 0], [0, 0, 0], [.125, .15, .07]);
    add(ear, ball, rosy, [s * -.005, -.005, -.045], [0, 0, 0], [.07, .09, .04]);
  });

  // 격자 면: at(세로, 가로)가 위치를, tone이 밝기를 돌려준다
  function weave(rows, cols, at, tone = () => 1) {
    const pos = [], tint = [], idx = [];
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) {
      const c = tone(i / rows, k / cols);
      pos.push(...at(i / rows, k / cols));
      tint.push(c, c, c);
      if (i && k) { const q = i * (cols + 1) + k, u = q - cols - 1; idx.push(q, u, q - 1, u, u - 1, q - 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // 두상보다 넉넉하게 부푼 머리 표면. turn은 앞에서 옆으로, down은 정수리에서 아래로
  const dome = (turn, down, lift = 0) => {
    const x = Math.sin(down) * Math.sin(turn), y = Math.cos(down), z = -Math.sin(down) * Math.cos(turn);
    const part = Math.exp(-((x / .07) ** 2)) * ease(.45, -.1, z), r = soft(x, y, z, 2.3) * (1 - part * .13) + lift;
    return V(x * r * .73, y * r * .75, z * r * (z < 0 ? .64 : .7));
  };

  // 앞머리: 가르마에서 관자놀이로 덮는 도톰한 두 덩이. 끝을 안으로 말아 두께를 낸다
  const bangs = weave(64, 240, (t, u) => {
    const turn = (u * 2 - 1) * Math.PI, d = Math.abs(turn / RAD), on = 1 - ease(92, 122, d);
    const hem = (d < 70 ? 40 + 48 * Math.sin(d / 70 * Math.PI / 2) ** .8 : 88 - ease(74, 122, d) * 46) * RAD;
    const down = hem * Math.min(1, t / .8), roll = Math.max(0, (t - .8) / .2) * Math.PI;
    const crease = [26, 47].reduce((sum, c) => sum + Math.exp(-(((d - c - down * 5) / 2.4) ** 2)), 0) * ease(.45, 1, down) * .022;
    return dome(turn, down + Math.sin(roll) * .08 * on, .035 * on - .012 - crease + (Math.cos(roll) - 1) * .07 * on);
  });

  // 뒷머리: 정수리에서 이어져 귀 뒤로 물결치며 벌어진다. 뒤쪽은 등에 붙는다
  const flow = (turn, y, r, beat) => {
    const s = Math.sign(turn), far = ease(115, 165, Math.abs(turn)), k = ease(-.05, .45, -y), a = (turn + s * Math.sin(-y * 7.4 + beat + 1.2) * 4 * k) * RAD;
    const d = r + ease(.15, .9, -y) * .07 * (1 - far) - far * ease(.42, .8, -y) * .2 + Math.sin(-y * 7.4 + beat) * .04 * k * (1 - far * .6);
    return V(d * 1.06 * Math.sin(a), y, -d * Math.cos(a));
  };
  const COLS = 200, comb = (deg) => Math.sqrt(Math.cos((deg - 180) * RAD * 4.3) ** 2 * .94 + .06);
  const strips = Array.from({ length: COLS + 1 }, (_, i) => {
    const deg = 84 + 192 * i / COLS, turn = deg > 180 ? deg - 360 : deg, lobe = comb(deg), beat = Math.abs(turn) / 60;
    const at = (y) => flow(turn, y, .635 + (lobe - .6) * .07 * ease(-.1, .5, -y), beat), len = -.92 - lobe * .1, tip = at(len);
    return new THREE.CatmullRomCurve3([
      ...[.02, .3, .6, .9, 1.2, 1.45].map((d) => dome(turn * RAD, d)), ...[-.2, -.34, -.48, -.62, -.78].map(at), tip,
      tip.clone().multiply(V(.93, 1, .93)).add(V(0, -.035, 0)), tip.clone().multiply(V(.84, 1, .84)).add(V(0, .02, 0)),
    ]);
  });
  const back = weave(90, COLS, (t, u) => strips[Math.round(u * COLS)].getPoint(t), (t, u) => {
    const deg = 84 + 192 * u, fine = Math.sin(deg * .62) * .05 + Math.sin(deg * 1.31 + 2) * .04;
    return 1 + (comb(deg) - .72) * .75 * ease(.2, .6, t) + fine * ease(.05, .3, t) + Math.exp(-(((t - .3) / .07) ** 2)) * .22;
  });

  // 귀 뒤에서 앞으로 보이는 굵은 다발
  function lock(turn, len, r, beat, w, h) {
    const curve = new THREE.CatmullRomCurve3([.24, .08, -.08, -.24, -.42, -.6, -.78, -.96].filter((y) => y > len + .1).concat(len).map((y) => flow(turn, y, r - ease(-.22, .16, y) * .17, beat)));
    return weave(60, 36, (t, u) => {
      const c = curve.getPointAt(t), go = curve.getTangentAt(t), n = V(c.x, 0, c.z).normalize(), x = V().crossVectors(go, n).normalize(), y = V().crossVectors(x, go);
      const f = Math.max(.01, ease(-.06, .5, t) * (1 - ease(.62, 1.3, t)) * Math.min(1, (1 - t) * 8) ** .5), a = -u * Math.PI * 2;
      return c.addScaledVector(x, Math.cos(a) * w * f).addScaledVector(y, Math.sin(a) * h * f ** .7);
    }, (t, u) => 1 + Math.sin(u * Math.PI * 14 + 1) * .07 * ease(.1, .4, t));
  }
  const locks = [-1, 1].map((s) => [lock(s * 103, -1.02, .6, .2, .19, .125)]);
  add(head, Clay.merge([[back], ...locks]), hair).receiveShadow = false;
  Object.assign(add(head, bangs, hair), { castShadow: false, receiveShadow: false });
  add(head, ball, under, [0, .06, .13], [0, 0, 0], [.6, .53, .5]).castShadow = false;
  add(head, ball, under, [0, -.3, .24], [0, 0, 0], [.52, .5, .3]);

  // 표정: 웃을 때 입을 벌리고 가끔 눈을 깜빡인다
  function mood(t, happy) {
    const shut = t % 3.7 < .13;
    face.map = faces[happy ? shut ? 'laugh' : 'hi' : shut ? 'blink' : 'smile'];
  }
  return { root, head, arms, mood };
};
