// 사이트 안에서 넘어올 때만 장면이 준비된 뒤 전환을 시작
if (document.referrer.startsWith(location.origin)) {
  document.head.insertAdjacentHTML('beforeend', '<link rel="expect" href="#ready" blocking="render">');
}
