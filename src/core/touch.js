/** Touch adapter: drive the same walk/look/action state as keyboard and mouse. */
export function createTouchControls(hud, canvas, player, actions) {
  const panel = document.createElement('div');
  panel.className = 'touch-controls';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="touch-dpad" role="group" aria-label="이동 방향">
      <button type="button" data-key="KeyW" aria-label="앞으로">↑</button>
      <button type="button" data-key="KeyA" aria-label="왼쪽">←</button>
      <button type="button" data-key="KeyS" aria-label="뒤로">↓</button>
      <button type="button" data-key="KeyD" aria-label="오른쪽">→</button>
    </div>
    <div class="touch-actions" role="group" aria-label="산책 조작">
      <button type="button" data-action="interact">상호작용</button>
      <button type="button" data-action="bike">스쿠터</button>
      <button type="button" data-action="orbit">행성</button>
      <button type="button" data-action="reset">처음 위치</button>
    </div>
    <button type="button" class="touch-pause" data-action="pause">일시정지</button>`;
  hud.root.appendChild(panel);
  let drag = null;
  const active = new Map();
  const clear = () => {
    for (const key of active.values()) player.touchKeys.delete(key);
    active.clear();
    drag = null;
  };
  for (const button of panel.querySelectorAll('[data-key]')) {
    const key = button.dataset.key;
    button.addEventListener('pointerdown', (e) => {
      if (!player.touchActive || (e.pointerType === 'mouse' && e.button !== 0)) return;
      button.setPointerCapture(e.pointerId);
      active.set(e.pointerId, key);
      player.touchKeys.add(key);
      e.preventDefault();
    });
    const release = (e) => {
      if (!active.delete(e.pointerId)) return;
      if (![...active.values()].includes(key)) player.touchKeys.delete(key);
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(event, release);
    }
  }
  for (const button of panel.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      if (!player.touchActive) return;
      actions[button.dataset.action]?.();
    });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!player.touchActive || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    player.look((e.clientX - drag.x) * 1.8, (e.clientY - drag.y) * 1.8);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });
  }
  window.addEventListener('blur', clear);
  return {
    setVisible(visible) {
      panel.hidden = !visible;
      hud.root.classList.toggle('touch-playing', visible);
      if (!visible) clear();
    },
  };
}
