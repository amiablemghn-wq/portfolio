// 글을 줄마다 감싸고, 스크롤한 구간의 글만 제자리에 보여 준다
window.Pin = (secs) => {
  const line = (html, i) => `<span class="ln" style="--i:${i}"><span>${html}</span></span>`;
  secs.forEach((s) => {
    const tit = s.querySelector('.tit'), rows = tit.innerHTML.split(/<br\s*\/?>/);
    tit.innerHTML = rows.map(line).join('');
    s.querySelectorAll('.desc, li, .row').forEach((el, i) => { el.innerHTML = line(el.innerHTML, rows.length + i); });
    s.classList.add('pin');
  });

  let old = -1, was = 0;
  // gap: 구간 사이에서 글을 비우고, 다음 구간에 다가서면 보여 줌
  return (scroll, move, gap) => {
    const at = Math.round(scroll), off = Math.abs(scroll - at);
    let now = old;
    if (!gap || old < 0 || (off < was && off < .37)) now = at;
    else if (off > was && off > .14) now = Math.floor(scroll) + .5;
    was = off;
    secs.forEach((s, i) => { s.style.translate = `0 ${(Math.min(.6, Math.max(-.6, i - scroll)) * move).toFixed(2)}px`; });
    if (now === old) return;
    const wait = old % 1 ? '.06s' : '.34s';
    old = now;
    secs.forEach((s, i) => { s.classList.toggle('on', i === now); s.classList.toggle('past', i < now); s.style.setProperty('--wait', wait); });
  };
};
