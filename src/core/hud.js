/* ------------------------------------------------------------------ *
 * Minimal HUD: a start card, a small crosshair, an interaction prompt
 * and a hint line that fades itself out.  Nothing else -- the frame is
 * the point.
 * ------------------------------------------------------------------ */

export function createHud({ volume = 0.34, hasMusic = true } = {}) {
  const el = (tag, cls, parent, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    (parent || document.body).appendChild(n);
    return n;
  };

  const root = el('div', 'hud');

  const crosshair = el('div', 'crosshair', root);
  const prompt = el('div', 'prompt', root, '');
  const toast = el('div', 'toast', root, '');
  const hint = el('div', 'hint', root,
    `<b>WASD</b> 걷기 &nbsp;·&nbsp; <b>Shift</b> 달리기 &nbsp;·&nbsp; <b>마우스</b> 둘러보기
     &nbsp;·&nbsp; <b>E</b> 상호작용 &nbsp;·&nbsp; <b>V</b> 전동 스쿠터
     &nbsp;·&nbsp; <b>P</b> 행성 보기 &nbsp;·&nbsp; <b>M</b> 음악
     &nbsp;·&nbsp; <b>C</b> 좌표 &nbsp;·&nbsp; <b>R</b> 처음 위치
     &nbsp;·&nbsp; <b>Esc</b> 일시정지`);

  /* Coordinate readout, off by default and toggled with C.
   *
   * It reports the *flat authoring* position, not the position on the sphere,
   * because that is the only coordinate system any of the builders, colliders
   * or camera calls use -- the planet projection is applied after everything is
   * placed.  The third line is a ready-made `__shot` argument, so a spot can be
   * quoted straight into a camera call or a bug report. */
  const coords = el('div', 'coords', root, '');
  let lastLine = '';

  const overlay = el('div', 'overlay', root);
  overlay.dataset.mode = 'start';
  overlay.innerHTML = `
    <section class="menu-panel" role="dialog" aria-labelledby="menu-title">
      <div class="menu-art" aria-hidden="true">
        <div class="art-index">일본 골목 · 오후 5:42</div>
        <div class="art-kanji" lang="ja">春の日本街</div>
        <div class="crossing-mark">
          <i class="bar"></i><i class="bar"></i>
          <span class="signal"><i></i><i></i></span>
        </div>
        <div class="art-caption">
          <span>천천히 걸어요</span>
          <strong lang="ja">桜の季節</strong>
        </div>
      </div>
      <div class="menu-copy">
        <div class="menu-kicker">
          <span class="start-only">고요한 봄날의 산책</span>
          <span class="pause-only">잠시 쉬어 가기</span>
        </div>
        <h1 id="menu-title">벚꽃 <span>건널목</span></h1>
        <div class="menu-jp"><span lang="ja">桜踏切</span> <small lang="en">SAKURA CROSSING</small></div>
        <p class="menu-description start-only">
          벚꽃이 핀 일본의 작은 마을을 천천히 걸어 보세요.
          철길을 건너 상점가와 물가를 따라가면, 애니메이션처럼 그려진 봄날의 저녁이 펼쳐집니다.
        </p>
        <p class="menu-description pause-only">
          마을은 떠나온 자리에 그대로 있어요.
          준비되면 산책을 이어가세요.
        </p>
        <div class="control-strip">
          <span><b>WASD</b> 이동</span>
          <span><b>마우스</b> 둘러보기</span>
          <span><b>E</b> 상호작용</span>
          <span><b>Shift</b> 달리기</span>
          <span><b>V</b> 전동 스쿠터</span>
          <span class="music-key"><b>M</b> 음악</span>
          <span><b>C</b> 좌표</span>
        </div>
        <div class="touch-intro">방향 버튼으로 이동 · 화면을 끌어 둘러보기</div>
        <label class="audio-control pause-only pause-stack">
          <span class="audio-head">
            <span>배경음악</span>
            <output for="music-volume">34%</output>
          </span>
          <input id="music-volume" class="volume-slider" type="range"
            min="0" max="100" step="1" value="34" aria-label="배경음악 음량" />
        </label>
        <button class="menu-action" type="button">
          <span class="start-only">산책 시작</span>
          <span class="pause-only">산책 계속하기</span>
          <i aria-hidden="true">→</i>
        </button>
        <div class="menu-foot">
          <span>3D 마을 · 2D 애니메이션풍</span>
          <span class="start-only">눌러서 시작</span>
          <span class="pause-only">Esc로 일시정지</span>
        </div>
      </div>
    </section>`;

  const actionButton = overlay.querySelector('.menu-action');
  const audioControl = overlay.querySelector('.audio-control');
  const volumeSlider = overlay.querySelector('.volume-slider');
  root.classList.toggle('no-music', !hasMusic);
  const volumeOutput = overlay.querySelector('.audio-head output');
  const setVolumeReadout = (value) => {
    const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
    volumeSlider.value = String(percent);
    volumeSlider.style.setProperty('--volume', `${percent}%`);
    volumeOutput.value = `${percent}%`;
    volumeOutput.textContent = `${percent}%`;
    volumeSlider.setAttribute('aria-valuetext', `${percent}%`);
  };
  setVolumeReadout(volume);

  let hintTimer = 0;
  let hintVisible = true;
  let toastTimer = null;
  let coordsOn = false;
  let coordsAcc = 0;
  let startedOnce = false;

  const api = {
    root,
    overlay,
    onStart: null,
    onVolumeChange: null,
    /** Brief centre-screen note that fades itself out. */
    flash(text, ms = 1400) {
      toast.textContent = text;
      toast.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('on'), ms);
    },
    setPrompt(text) {
      if (text) {
        prompt.textContent = text;
        prompt.classList.add('on');
      } else {
        prompt.classList.remove('on');
      }
    },
    setPlanetView(on) {
      crosshair.classList.toggle('hidden', on);
    },
    setLocked(locked) {
      if (locked) startedOnce = true;
      overlay.dataset.mode = startedOnce ? 'paused' : 'start';
      overlay.classList.toggle('hidden', locked);
      overlay.setAttribute('aria-hidden', locked ? 'true' : 'false');
      crosshair.classList.toggle('on', locked);
      if (locked) {
        hintTimer = 0;
        hintVisible = true;
        hint.classList.remove('faded');
      } else {
        const focusContinue = () => {
          if (!overlay.classList.contains('hidden')) actionButton.focus({ preventScroll: true });
        };
        focusContinue();
        requestAnimationFrame(focusContinue);
      }
    },
    setVolume(value) {
      setVolumeReadout(value);
    },
    setMuted(muted) {
      audioControl.classList.toggle('muted', muted);
    },
    toggleHint() {
      hintVisible = !hintVisible;
      hint.classList.toggle('faded', !hintVisible);
      hintTimer = hintVisible ? 0 : 1e9;
    },
    toggleCoords() {
      coordsOn = !coordsOn;
      coords.classList.toggle('on', coordsOn);
      coordsAcc = 1e9;
      return coordsOn;
    },
    get coordsVisible() { return coordsOn; },
    /**
     * @param p  the player's flat position (x, y = ground/feet height, z)
     * @param yaw,pitch  the look direction, in the same units `__shot` takes
     */
    setCoords(p, yaw, pitch, dt = 0) {
      if (!coordsOn) return;
      // ten updates a second: at frame rate the digits are unreadable
      coordsAcc += dt;
      if (coordsAcc < 0.1) return;
      coordsAcc = 0;
      const n = (v, d = 2) => v.toFixed(d);
      // fold the yaw into (-PI, PI] so it matches what the camera calls use
      let y = yaw % (Math.PI * 2);
      if (y > Math.PI) y -= Math.PI * 2;
      if (y <= -Math.PI) y += Math.PI * 2;
      /* Which way that yaw is actually looking.
       *
       * `forward = (-sin yaw, 0, -cos yaw)`, so yaw 0 faces -z and yaw grows
       * *clockwise* through -x: the index has to count down the table, not up.
       * Counting up gets every direction except north and south exactly
       * mirrored, which is worse than having no compass at all. */
      const DIRS = ['북 +z', '북서', '서 -x', '남서',
        '남 -z', '남동', '동 +x', '북동'];
      const compass = DIRS[(((4 - Math.round((y / (Math.PI * 2)) * 8)) % 8) + 8) % 8];
      lastLine = `{ pos: [${n(p.x, 1)}, 0, ${n(p.z, 1)}], yaw: ${n(y)}, pitch: ${n(pitch)} }`;
      coords.innerHTML =
        `<span class="k">x</span>${n(p.x)} <span class="k">z</span>${n(p.z)} `
        + `<span class="k">y</span>${n(p.y)}<br>`
        + `<span class="k">yaw</span>${n(y)} <span class="k">pitch</span>${n(pitch)}`
        + ` <span class="d">${compass}</span><br>`
        + `<span class="s">${lastLine}</span>`
        + `<br><span class="d">클릭 또는 Shift+C로 복사</span>`;
    },
    /**
     * Copy the current position to the clipboard.
     *
     * Two routes because neither is reliable on its own: `navigator.clipboard`
     * needs a secure context and a user gesture, and a pointer-locked canvas
     * swallows the click.  The textarea fallback works in both cases.
     */
    copyCoords() {
      if (!lastLine) return false;
      const done = () => { api.flash('복사됨 · ' + lastLine, 2200); return true; };
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(lastLine).then(done, () => api.copyFallback(lastLine));
          return true;
        }
      } catch { /* fall through to the textarea */ }
      return api.copyFallback(lastLine) ? done() : false;
    },
    copyFallback(text) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    },
    update(dt, locked) {
      if (!locked || !hintVisible) return;
      hintTimer += dt;
      if (hintTimer > 11) {
        hint.classList.add('faded');
        hintVisible = false;
      }
    },
  };

  actionButton.addEventListener('click', (e) => {
    e.stopPropagation();
    api.onStart?.(e);
  });
  overlay.addEventListener('click', (e) => {
    if (e.pointerType === 'touch' || e.target.closest('.audio-control')) return;
    api.onStart?.(e);
  });
  for (const event of ['click', 'pointerdown', 'pointerup']) {
    audioControl.addEventListener(event, (e) => e.stopPropagation());
  }
  volumeSlider.addEventListener('input', () => {
    const next = Number(volumeSlider.value) / 100;
    setVolumeReadout(next);
    api.onVolumeChange?.(next);
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyH') api.toggleHint();
    if (e.code === 'KeyC') {
      // Shift+C copies the position; plain C toggles the readout
      if (e.shiftKey) {
        if (coordsOn) api.copyCoords();
      } else {
        api.flash(api.toggleCoords() ? '좌표 표시' : '좌표 숨김', 900);
      }
    }
  });

  // the readout is clickable too, for when the pointer is not locked
  coords.style.pointerEvents = 'auto';
  coords.style.cursor = 'copy';
  coords.addEventListener('click', (e) => {
    e.stopPropagation();
    api.copyCoords();
  });

  return api;
}
