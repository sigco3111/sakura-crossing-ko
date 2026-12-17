// Canvas signs are painted once, so load the bundled face before the world is built.
const ready = document.fonts
  ? Promise.allSettled([
      document.fonts.load('700 14px "Crossing Korean"', '벚꽃'),
      document.fonts.load('600 24px "Crossing Japanese"', '桜踏切'),
    ])
  : Promise.resolve();
const status = document.getElementById('loading');
ready.then(() => import('./main.js')).then(() => {
  status.hidden = true;
}).catch((error) => {
  status.textContent = '마을을 열지 못했어요. WebGL 2를 지원하는 브라우저에서 다시 시도해 주세요.';
  console.error(error);
});
