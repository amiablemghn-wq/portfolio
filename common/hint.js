// 스크롤 안내, 누르기 표시
(() => {
  const add = (tag, cls, html) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.innerHTML = html;
    document.body.append(el);
    return el;
  };

  // 맨 위에서만 보이고, 누르면 다음 구간으로 내려간다
  window.Cue = (text, go = () => scrollBy({ top: innerHeight, behavior: 'smooth' })) => {
    const el = add('button', 'cue', `<i></i><span>${text}</span>`);
    const show = () => el.classList.toggle('off', scrollY > innerHeight * .15);
    el.type = 'button';
    el.onclick = go;
    addEventListener('scroll', show, { passive: true });
    show();
  };

  // 누를 수 있는 물체를 손가락으로 짚는다. 한 번 누르면 더 나오지 않는다
  window.Tap = (text) => {
    const el = add('p', 'tap', `<svg viewBox="0 0 24 24"><path d="M10 9.5V4a2 2 0 0 0-4 0v11l-1.4-1.4a2 2 0 0 0-2.8 2.8l3.6 3.6A7 7 0 0 0 10.4 22H14a8 8 0 0 0 8-8v-3a2 2 0 0 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0z"/></svg><span>${text}</span>`);
    const canvas = document.querySelector('.scene'), v = new THREE.Vector3();
    let used = false;
    el.setAttribute('aria-hidden', 'true');
    const tap = (obj, camera, x = 0, y = 0) => {
      el.classList.toggle('on', !used && !!obj);
      if (used || !obj) return;
      obj.localToWorld(v.set(x, y, 0)).project(camera);
      const r = canvas.getBoundingClientRect(), px = r.left + (v.x + 1) / 2 * r.width, py = r.top + (1 - v.y) / 2 * r.height;
      el.classList.toggle('flip', px + el.lastChild.offsetWidth + 40 > innerWidth - (innerWidth < 768 ? 0 : 170));
      el.style.transform = `translate(${px}px, ${py}px)`;
    };
    tap.done = () => { used = true; };
    return tap;
  };
})();
