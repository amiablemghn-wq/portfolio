// 고무 오리 모형: 앞이 +x
window.Duck = (() => {
  const ball = new THREE.SphereGeometry(1, 40, 28);

  function bodyGeo() {
    const g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) * 1.12, y = p.getY(i) * .84, z = p.getZ(i) * .98;
      const t = Math.max(0, -x - .4) / .72;
      y += t * t * .34;
      z *= 1 - t * t * .3;
      x -= t * t * .1;
      if (y < -.42) y = -.42 + (y + .42) * .3;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }

  const geo = {
    body: bodyGeo(),
    wing: Clay.merge([[ball, [0, 0, 0], [0, 0, 0], [.5, .33, .14]], [ball, [-.36, .06, 0], [0, 0, .35], [.24, .17, .1]]]),
    bill: Clay.merge([[ball, [0, .05, 0], [0, 0, .12], [.34, .085, .25]], [ball, [-.05, -.06, 0], [0, 0, -.08], [.27, .07, .2]]]),
  };

  return function (scale = 1, color = 0xffc414) {
    const yellow = Clay.mat(color, { roughness: .32, envMapIntensity: .5 }), orange = Clay.mat(0xff7a2a, { roughness: .3 }), black = Clay.mat(0x1d1420, { roughness: .15 });
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
    const add = (parent, g, m, pos, s = 1) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(...pos);
      typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s);
      o.castShadow = true;
      parent.add(o);
      return o;
    };
    add(body, geo.body, yellow, [0, .3, 0]);
    const wings = [1, -1].map((s) => {
      const w = add(body, geo.wing, yellow, [-.1, .36, s * .92]);
      w.rotation.set(s * -.22, s * .14, .12);
      return w;
    });
    head.position.set(.62, .98, 0);
    add(head, ball, yellow, [.08, .34, 0], [.6, .58, .58]);
    add(head, geo.bill, orange, [.74, .24, 0]);
    [1, -1].forEach((s) => {
      add(head, ball, black, [.47, .5, s * .37], .088);
      add(head, ball, Clay.mat(0xffffff, { roughness: .2 }), [.53, .545, s * .39], .03).castShadow = false;
    });
    body.add(head);
    root.add(body);
    root.scale.setScalar(scale);
    return { root, body, head, wings, x: 0, z: 0, vx: 0, vz: 0, turn: 0, peck: 0, beat: 0, go: false };
  };
})();
