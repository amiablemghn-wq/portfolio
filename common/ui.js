// 시안 전환, 커서 이름표, 작업 보기
(() => {
  const here = location.pathname;
  const nav = document.createElement('nav');
  nav.className = 'switch';
  nav.innerHTML = [['01_building', '01 건물'], ['02_fall', '02 연도 낙하'], ['03_pond', '03 작업 연못']]
    .map(([dir, label]) => `<a href="../${dir}/index.html"${here.includes(dir) ? ' class="on" aria-current="page"' : ''}>${label}</a>`).join('');
  document.body.append(nav);
  document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="data:,">');

  const tip = document.createElement('div');
  tip.className = 'tip';
  document.body.append(tip);
  window.Tip = {
    show(x, y, name, desc) {
      tip.innerHTML = '<b></b><span></span>';
      tip.firstChild.textContent = name;
      tip.lastChild.textContent = desc;
      const left = Math.min(x + 18, innerWidth - tip.offsetWidth - 12);
      tip.style.transform = `translate(${left}px, ${y + 18}px)`;
      tip.classList.add('on');
    },
    hide() { tip.classList.remove('on'); },
  };

  const el = document.createElement('div');
  el.className = 'viewer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="dim"></div><figure class="screen"><img alt=""></figure>
    <div class="info"><div><p class="name"></p><p class="desc"></p></div><a class="go" target="_blank" rel="noopener">사이트 열기</a></div>
    <button class="close" type="button">닫기</button>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s);
  let from = null, last = null;

  const start = () => {
    const w = $('.screen').offsetWidth;
    return from
      ? { x: from.x - innerWidth / 2, y: from.y - innerHeight * .44, scale: from.w / w, rotationY: from.ry || 0, rotationZ: from.rz || 0 }
      : { x: 0, y: 80, scale: .8, rotationY: 0, rotationZ: 0 };
  };

  window.Viewer = {
    isOpen: false,
    open(p, rect) {
      from = rect; last = document.activeElement; this.isOpen = true;
      Tip.hide();
      $('.name').textContent = p.name;
      $('.desc').textContent = p.open ? `${p.date}, ${p.type}` : `${p.date}, ${p.type}. 지금은 문을 닫은 사이트입니다.`;
      $('.go').style.display = p.url ? '' : 'none';
      if (p.url) $('.go').href = p.url;
      if (p.img) { $('.screen img').src = `../common/shot/${p.img}.jpg`; $('.screen img').alt = `${p.name} 화면`; }
      el.classList.toggle('no-img', !p.img);
      el.classList.add('on');
      gsap.killTweensOf([$('.dim'), $('.screen'), $('.info')]);
      gsap.fromTo($('.dim'), { opacity: 0 }, { opacity: .88, duration: .5 });
      gsap.fromTo($('.screen'), { xPercent: -50, yPercent: -50, ...start() }, { x: 0, y: 0, scale: 1, rotationY: 0, rotationZ: 0, duration: .9, ease: 'expo.out' });
      gsap.fromTo($('.info'), { opacity: 0 }, { opacity: 1, duration: .4, delay: p.img ? .4 : .1 });
      $('.close').focus({ preventScroll: true });
    },
    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      gsap.to($('.info'), { opacity: 0, duration: .2 });
      gsap.to($('.screen'), { ...start(), duration: .55, ease: 'power3.inOut' });
      gsap.to($('.dim'), { opacity: 0, duration: .55, onComplete: () => { if (!this.isOpen) el.classList.remove('on'); } });
      if (last) last.focus({ preventScroll: true });
    },
  };
  $('.close').onclick = $('.dim').onclick = () => Viewer.close();
  addEventListener('keydown', (e) => { if (e.key === 'Escape') Viewer.close(); });
})();
