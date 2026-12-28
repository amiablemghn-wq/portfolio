// 찰흙 느낌 3D 도구: 둥근 상자, 합치기, 재질, 주변광
(() => {
  const cache = {};
  const mats = [];

  // 모서리 r, 위에서 본 모퉁이 R
  function box(w, h, d, r = .1, R = r) {
    R = Math.min(R, w / 2, d / 2);
    r = Math.min(r, h / 2, R);
    const key = [w, h, d, r, R].map((v) => v.toFixed(3)).join();
    if (cache[key]) return cache[key];
    const k = R > 1 ? 12 : 4, ring = [], prof = [], pos = [], nor = [], idx = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
      for (let i = 0; i <= k; i++) {
        const a = (q + i / k) * Math.PI / 2;
        ring.push([sx * (w / 2 - R), sz * (d / 2 - R), Math.cos(a), Math.sin(a)]);
      }
    });
    [-1, 1].forEach((side) => {
      for (let i = 0; i <= 4; i++) {
        const a = (side < 0 ? i / 4 - 1 : i / 4) * Math.PI / 2;
        prof.push([R - r + r * Math.cos(a), side * (h / 2 - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
      }
    });
    prof.forEach(([out, y, nr, ny]) => ring.forEach(([cx, cz, nx, nz]) => {
      pos.push(cx + nx * out, y, cz + nz * out);
      nor.push(nx * nr, ny, nz * nr);
    }));
    const n = ring.length, last = (prof.length - 1) * n, c = pos.length / 3;
    pos.push(0, -h / 2, 0, 0, h / 2, 0);
    nor.push(0, -1, 0, 0, 1, 0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let p = 0; p < prof.length - 1; p++) idx.push(p * n + i, p * n + n + i, p * n + j, p * n + j, p * n + n + i, p * n + n + j);
      idx.push(c, i, j, c + 1, last + j, last + i);
    }
    return cache[key] = geo(pos, nor, idx);
  }

  // 가운데가 뚫린 둥근 테두리: 두께 t
  function rim(w, h, d, t, r, R) {
    const k = 12, ring = [], prof = [], pos = [], nor = [], idx = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
      for (let i = 0; i <= k; i++) {
        const a = (q + i / k) * Math.PI / 2;
        ring.push([sx * (w / 2 - R), sz * (d / 2 - R), Math.cos(a), Math.sin(a)]);
      }
    });
    for (let i = 0; i <= 5; i++) { const a = (i / 5 - 1) * Math.PI / 2; prof.push([R - r + r * Math.cos(a), r - h / 2 + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    for (let i = 0; i <= 10; i++) {
      const a = i / 10 * Math.PI, c = Math.cos(a);
      if (i === 5) prof.push([R - r, h / 2, 0, 1]);
      prof.push([(i > 4 ? R - t + r : R - r) + r * c, h / 2 - r + r * Math.sin(a), c, Math.sin(a)]);
    }
    prof.push([R - t, -h / 2, -1, 0]);
    prof.forEach(([out, y, nr, ny]) => ring.forEach(([cx, cz, nx, nz]) => {
      pos.push(cx + nx * out, y, cz + nz * out);
      nor.push(nx * nr, ny, nz * nr);
    }));
    const n = ring.length;
    for (let i = 0; i < n; i++) for (let p = 0, j = (i + 1) % n; p < prof.length - 1; p++) idx.push(p * n + i, p * n + n + i, p * n + j, p * n + j, p * n + n + i, p * n + n + j);
    return geo(pos, nor, idx);
  }

  function geo(pos, nor, idx, col) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  // [모양, 위치, 회전, 크기] 여러 개를 하나로
  function merge(parts) {
    const pos = [], nor = [], idx = [], col = [];
    parts.forEach(([g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
      const c = g.clone().applyMatrix4(m), base = pos.length / 3;
      pos.push(...c.attributes.position.array);
      nor.push(...c.attributes.normal.array);
      if (c.attributes.color) col.push(...c.attributes.color.array);
      c.index.array.forEach((i) => idx.push(i + base));
    });
    return geo(pos, nor, idx, col.length ? col : null);
  }

  function mat(color, opt = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: .55, envMapIntensity: .4, ...opt });
    mats.push(m);
    return m;
  }

  // 부드러운 스튜디오 조명을 비친 듯한 주변광
  function env(renderer) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), p = g.attributes.position, col = [];
    const top = new THREE.Color(0xffffff), mid = new THREE.Color(0xc9d2f2), low = new THREE.Color(0xe8b99a), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10;
      c.copy(mid).lerp(y > 0 ? top : low, Math.abs(y));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    [[6, 6, 4, 3], [-7, 3, 3, 2]].forEach(([x, y, z, size]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 6) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    });
    return new THREE.PMREMGenerator(renderer).fromScene(s, .04).texture;
  }

  window.Clay = { box, rim, merge, mat, mats, env };
})();
