// 하늘, 바닥 그림자, 창문 불빛 번짐
(() => {
  const FULL = new THREE.PlaneGeometry(2, 2);
  const flat = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }';
  const noise = 'float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5; }\n';
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: flat, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

  // 위아래 색이 다른 하늘
  window.Sky = (scene) => {
    const top = new THREE.Color(), low = new THREE.Color();
    const m = new THREE.Mesh(FULL, pass({ uTop: { value: top }, uLow: { value: low } }, `
      uniform vec3 uTop, uLow; varying vec2 vUv;
      ${noise}
      void main() {
        gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0., 1., vUv.y)) * (1. + noise(gl_FragCoord.xy) * .015), 1.);
        #include <colorspace_fragment>
      }`));
    m.frustumCulled = false;
    m.renderOrder = -10;
    scene.add(m);
    return { top, low };
  };

  // 바닥에 닿는 곳의 옅은 그림자. rects: [x, z, 폭/2, 깊이/2], dots: (x, z, 반지름)
  window.Contact = (w, d, z, y, rects, dots, ink = 0x32494f) => {
    if (!rects.length) rects = [[99, 99, 0, 0]];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uRects: { value: rects.map((r) => new THREE.Vector4(...r)) }, uDots: { value: dots }, uZ: { value: z }, uInk: { value: new THREE.Color(ink) } },
      vertexShader: 'uniform float uZ; varying vec2 vAt;\nvoid main() { vAt = vec2(position.x, uZ - position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform vec3 uInk; uniform vec4 uRects[${rects.length}]; uniform vec3 uDots[${dots.length}]; varying vec2 vAt;
        void main() {
          float light = 1.;
          for (int i = 0; i < ${rects.length}; i++) {
            float far = length(max(abs(vAt - uRects[i].xy) - uRects[i].zw, 0.));
            light *= 1. - .55 * pow(1. - smoothstep(0., 1.5, far), 2.);
          }
          for (int i = 0; i < ${dots.length}; i++) light *= 1. - .5 * (1. - smoothstep(.2, 1., length(vAt - uDots[i].xy) / uDots[i].z));
          gl_FragColor = vec4(uInk, 1. - light);
          #include <colorspace_fragment>
        }`,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, y, z);
    return m;
  };

  // 불빛 번짐: 알파가 낮은 곳(불 켜진 창)만 흐려서 더한다
  window.Glow = (renderer) => {
    const cam = new THREE.Camera(), quad = new THREE.Mesh(FULL), stage = new THREE.Scene();
    quad.frustumCulled = false;
    stage.add(quad);
    const target = (samples = 0) => {
      const t = new THREE.WebGLRenderTarget(1, 1, { samples, depthBuffer: !!samples });
      t.texture.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const shot = target(4), near = [target(), target()], wide = [target(), target()];
    const pick = pass({ uMap: { value: shot.texture } }, `
      uniform sampler2D uMap; varying vec2 vUv;
      void main() { vec4 c = texture2D(uMap, vUv); gl_FragColor = vec4(c.rgb * (1. - c.a), 1.); }`);
    const copy = pass({ uMap: { value: near[0].texture } }, 'uniform sampler2D uMap; varying vec2 vUv;\nvoid main() { gl_FragColor = texture2D(uMap, vUv); }');
    const blur = pass({ uMap: { value: null }, uStep: { value: new THREE.Vector2() } }, `
      uniform sampler2D uMap; uniform vec2 uStep; varying vec2 vUv;
      void main() {
        vec3 sum = vec3(0.); float all = 0.;
        for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 24.); sum += texture2D(uMap, vUv + uStep * float(i)).rgb * k; all += k; }
        gl_FragColor = vec4(sum / all, 1.);
      }`);
    const last = pass({ uMap: { value: shot.texture }, uNear: { value: near[0].texture }, uWide: { value: wide[0].texture }, uPower: { value: 0 } }, `
      uniform sampler2D uMap, uNear, uWide; uniform float uPower; varying vec2 vUv;
      ${noise}
      void main() {
        vec4 c = texture2D(uMap, vUv);
        vec3 glow = texture2D(uNear, vUv).rgb * .3 + texture2D(uWide, vUv).rgb * .2;
        gl_FragColor = vec4(c.rgb + glow * uPower * mix(.25, 1., c.a), 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += noise(gl_FragCoord.xy) / 255.;
      }`);
    const draw = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, cam); };
    const soften = ([a, b]) => {
      blur.uniforms.uMap.value = a.texture; blur.uniforms.uStep.value.set(1 / a.width, 0); draw(blur, b);
      blur.uniforms.uMap.value = b.texture; blur.uniforms.uStep.value.set(0, 1 / a.height); draw(blur, a);
    };
    const buf = new THREE.Vector2();
    return {
      size() {
        renderer.getDrawingBufferSize(buf);
        shot.setSize(buf.x, buf.y);
        near.forEach((t) => t.setSize(Math.ceil(buf.x / 4), Math.ceil(buf.y / 4)));
        wide.forEach((t) => t.setSize(Math.ceil(buf.x / 16), Math.ceil(buf.y / 16)));
      },
      render(scene, camera, power) {
        renderer.setRenderTarget(shot);
        renderer.render(scene, camera);
        if (power > 0) {
          draw(pick, near[0]);
          soften(near);
          draw(copy, wide[0]);
          soften(wide);
        }
        last.uniforms.uPower.value = power;
        draw(last, null);
      },
    };
  };
})();
