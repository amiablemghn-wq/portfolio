// 하단 탭과 메뉴
(() => {
  const here = location.pathname, root = document.documentElement;
  const TABS = [['01_building', '01 건물'], ['02_fall', '02 연도 낙하'], ['03_pond', '03 작업 연못']];
  const at = TABS.findIndex(([dir]) => here.includes(dir));
  document.head.insertAdjacentHTML('beforeend', '<link rel="icon" type="image/svg+xml" href="../common/favicon.svg">');

  const add = (tag, cls, html) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.innerHTML = html;
    document.body.append(el);
    return el;
  };

  if (at >= 0) {
    const nav = add('nav', 'switch', `<i class="pill"></i><div class="tabs">${TABS.map(([dir, label], i) =>
      `<a href="../${dir}/index.html"${i === at ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>`);
    nav.setAttribute('aria-label', '작업 보는 방식');
    const links = [...nav.querySelectorAll('a')];
    const mark = (now) => {
      nav.style.setProperty('--at', now);
      links.forEach((a, i) => a.classList.toggle('on', i === now));
    };
    nav.onclick = (e) => {
      const i = links.indexOf(e.target.closest('a'));
      if (i >= 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey) mark(i);
    };
    addEventListener('pagehide', () => mark(at));
    mark(at);
  }

  const LINKS = [
    ['../01_building/index.html', 'Project', '작업한 사이트', at >= 0],
    ['../about/index.html', 'About', '소개와 연락처', here.includes('/about/')],
  ];
  const menu = add('nav', 'menu', LINKS.map(([href, name, desc, on]) =>
    `<a href="${href}"${on ? ' aria-current="page"' : ''}><b>${name}</b><span>${desc}</span></a>`).join(''));
  const btn = add('button', 'menu_btn', '<i></i><i></i>');
  btn.type = 'button';
  menu.inert = true;

  let timer;
  function toggle(on, sec = 620) {
    clearTimeout(timer);
    root.classList.toggle('menu_on', on);
    if (on) root.classList.add('menu_in');
    else timer = setTimeout(() => root.classList.remove('menu_in'), sec);
    menu.inert = !on;
    btn.setAttribute('aria-expanded', on);
    btn.setAttribute('aria-label', on ? '메뉴 닫기' : '메뉴 열기');
  }
  const isOn = () => root.classList.contains('menu_on');
  toggle(false, 0);

  btn.onclick = () => toggle(!isOn());
  menu.onclick = (e) => {
    const a = e.target.closest('a');
    if (a && new URL(a.href).pathname !== here) return;
    e.preventDefault();
    toggle(false);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOn()) { toggle(false); btn.focus(); } });
  addEventListener('pagehide', () => { root.classList.remove('menu_on', 'menu_in'); toggle(false, 0); });
})();
