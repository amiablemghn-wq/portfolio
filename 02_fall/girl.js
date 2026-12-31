// 함께 떨어지는 캐릭터: 첫 화면 옆에서 뛰어들어 낙하산으로 내려앉는다
window.Girl = (scene) => {
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const body = new THREE.Group(), { root: me, head, arms, mood } = window.Me();
  // 의자는 숨긴다
  me.children.slice(0, 4).forEach((m) => { m.visible = false; });
  me.position.y = -1.9;
  body.add(me);
  body.scale.setScalar(1.35);
  scene.add(body);

  // 낙하산
  const chute = new THREE.Group(), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 516; c.height = 8;
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#fff' : '#ff7a59'; g.fillRect(i * 43, 0, 43, 8); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const top = new THREE.Mesh(new THREE.SphereGeometry(3.6, 48, 16, 0, Math.PI * 2, 0, 1.3), Clay.mat(0xffffff, { map, side: THREE.DoubleSide, roughness: .8 }));
  const pts = [], y = 3.6 * Math.cos(1.3), r = 3.6 * Math.sin(1.3);
  for (let i = 0; i < 12; i++) pts.push(Math.cos(i / 6 * Math.PI) * r, y, Math.sin(i / 6 * Math.PI) * r, i > 3 && i < 9 ? -.4 : .4, -3.6, 0);
  const ropes = new THREE.BufferGeometry();
  ropes.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  chute.add(top, new THREE.LineSegments(ropes, new THREE.LineBasicMaterial({ color: 0xffffff })));
  chute.position.y = 4;
  body.add(chute);

  const zone = new THREE.Sphere(body.position, 2.3);
  return {
    body, zone,
    // land: 0 위에서 내려다봄, 1 옆에서 바라봄
    update({ cam, floor, land, t, wind, mouse, camera }) {
      const narrow = camera.aspect < 1, air = 1 - land, wait = 1 - ease(5, -5, cam);
      const open = ease(floor + 50, floor + 32, cam), down = ease(floor + 19, floor + 15.3, cam);
      const half = 11 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
      body.position.set(
        (narrow ? 0 : half * .73) * wait + mouse.sx * 5 * air * (1 - wait),
        cam - 11 - 2 * land,
        (narrow ? -5.4 : 3.3) * wait + (mouse.sy * 3 + .4) * air * (1 - wait));
      body.rotation.set(-Math.PI / 2 * air + Math.sin(t * 1.3) * .16 * air, Math.PI + Math.sin(t * .9) * .22 * air, (Math.sin(cam * .035) * .5 + Math.sin(t * 1.1) * .1) * air);
      const flap = Math.sin(t * 9) * (.05 + wind * .16) * air;
      arms.forEach((a, i) => {
        const s = i ? 1 : -1;
        a.rotation.z = s * mix(1.85 + flap * s + Math.sin(t * 2 + i) * .12, mix(2.7, .5, down), land);
      });
      head.rotation.set(Math.sin(t * 1.7) * .06, 0, Math.sin(t * 1.1) * .08);
      mood(t, wind > .25 || down > .5);
      chute.visible = open > .01;
      chute.scale.set(Math.max(.05, open), Math.max(.05, open * (1 + Math.sin(t * 2) * .02)), Math.max(.05, open));
      if (!land) return;
      camera.position.set(mouse.sx * 2 * land, body.position.y + mix(11, 3.4, land), land * (narrow ? 21 : 16));
      camera.up.set(0, land, -air).normalize();
      camera.lookAt(0, body.position.y + 2.7 * land, 0);
    },
  };
};
