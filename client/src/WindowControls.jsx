import { useLayoutEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import './WindowControls.css';
import { raiseWindow } from './windowStack';

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function PopupWindowControls() {
  const map = useMap();
  return <WindowControls popupMap={map} />;
}

export default function WindowControls({ popupMap }) {
  const bar = useRef(null);
  useLayoutEffect(() => {
    const toolbar = bar.current;
    const root = popupMap ? toolbar.closest('.leaflet-popup') : toolbar.parentElement;
    if (!root) return;
    const content = popupMap ? toolbar.closest('.leaflet-popup-content') : root;
    root.classList.add('window-draggable');
    const activate = () => raiseWindow(root);
    if (!popupMap) {
      activate();
      root.addEventListener('pointerdown', activate, true);
      root.addEventListener('focusin', activate);
    }
    let gesture;
    let moved = false;
    let shiftX = 0, shiftY = 0;
    const box = () => root.getBoundingClientRect();

    function place(x, y, width, height) {
      const viewportW = document.documentElement.clientWidth;
      const viewportH = document.documentElement.clientHeight;
      width = clamp(width, Math.min(200, viewportW), viewportW);
      height = clamp(height, Math.min(115, viewportH), viewportH);
      x = clamp(x, 0, viewportW - width);
      y = clamp(y, 0, viewportH - height);
      if (popupMap) {
        const before = box();
        content.style.setProperty('--win-w', Math.max(120, content.offsetWidth + width - before.width) + 'px');
        content.style.setProperty('--win-h', Math.max(60, content.offsetHeight + height - before.height) + 'px');
        content.classList.add('window-popup-sized');
        const after = box();
        shiftX += x - after.left;
        shiftY += y - after.top;
        root.style.translate = shiftX + 'px ' + shiftY + 'px';
      } else {
        root.classList.add('window-positioned');
        for (const [key, value] of Object.entries({ x, y, w: width, h: height })) {
          root.style.setProperty('--win-' + key, value + 'px');
        }
      }
      moved = true;
    }

    function reset() {
      root.classList.remove('window-positioned');
      content.classList.remove('window-popup-sized');
      for (const key of ['x', 'y', 'w', 'h']) content.style.removeProperty('--win-' + key);
      if (popupMap) root.style.removeProperty('translate');
      gesture = null;
      shiftX = shiftY = 0;
      moved = false;
    }

    function adjust(rect, dx, dy, resize) {
      if (resize) {
        place(rect.left, rect.top, Math.min(innerWidth - rect.left, rect.width + dx),
          Math.min(innerHeight - rect.top, rect.height + dy));
      } else place(rect.left + dx, rect.top + dy, rect.width, rect.height);
    }
    function down(e) {
      if (!e.isPrimary || e.button !== 0) return;
      const resize = !!e.target.closest('[data-window-action="resize"]');
      if (!resize && e.target.closest('button,input,textarea,select,label,a,[contenteditable],[role="button"],.edit-icon,.thumb,.equipment-card-clickable,.layer-option')) return;
      // Leave the native scrollbar free for dragging.
      const bounds = box();
      if (e.clientX >= bounds.left + root.clientLeft + root.clientWidth ||
          e.clientY >= bounds.top + root.clientTop + root.clientHeight) return;
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, rect: bounds, resize };
      root.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    }
    function move(e) {
      if (gesture?.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < 4 && !gesture.started) return;
      gesture.started = true;
      adjust(gesture.rect, e.clientX - gesture.x, e.clientY - gesture.y, gesture.resize);
      e.stopPropagation();
    }
    function end(e) { if (gesture?.id === e.pointerId) gesture = null; }
    function key(e) {
      if (!toolbar.contains(e.target)) return;
      if (e.key === 'Home') { reset(); e.preventDefault(); return; }
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const delta = directions[e.key];
      if (!delta) return;
      e.preventDefault(); e.stopPropagation();
      adjust(box(), delta[0] * 16, delta[1] * 16, !e.shiftKey);
    }
    function fit() {
      if (!moved) return;
      const r = box();
      place(r.left, r.top, r.width, r.height);
    }
    const events = { pointerdown: down, pointermove: move, pointerup: end, pointercancel: end, lostpointercapture: end, keydown: key };
    for (const [type, handler] of Object.entries(events)) root.addEventListener(type, handler);
    toolbar.addEventListener('dblclick', reset);
    function closePopup(e) { if (e.popup.getElement() === root) reset(); }
    popupMap?.on('popupclose', closePopup);
    window.addEventListener('resize', fit);
    return () => {
      for (const [type, handler] of Object.entries(events)) root.removeEventListener(type, handler);
      toolbar.removeEventListener('dblclick', reset);
      popupMap?.off('popupclose', closePopup);
      root.classList.remove('window-draggable');
      root.removeEventListener('pointerdown', activate, true);
      root.removeEventListener('focusin', activate);
      window.removeEventListener('resize', fit);
      reset();
    };
  }, [popupMap]);

  return <div ref={bar} className="window-controls" role="group" aria-label="Керування вікном">
    <button type="button" data-window-action="resize" title="Тягніть для зміни розміру. Стрілки — розмір, Shift + стрілки — рух, Home — скинути" aria-label="Змінити розмір вікна">⤡</button>
  </div>;
}
