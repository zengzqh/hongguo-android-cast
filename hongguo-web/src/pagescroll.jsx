import React, { useEffect, useRef, useState } from 'react';
import Icon from './icons.jsx';

// On-screen page scroll for TV browsers driven by a cursor or remote. Each click moves about one screen;
// holding a button keeps scrolling. The pad sits on the right edge, starts in the middle, and can be
// dragged up or down by its grip; the position is remembered on this device.
const KEY = 'hongguo-web-v1:page-scroll-top';
const MIN_TOP = 12;
const MAX_TOP = 88;
const clamp = value => Math.min(MAX_TOP, Math.max(MIN_TOP, value));

function readTop() {
  try {
    const value = Number(JSON.parse(localStorage.getItem(KEY)));
    return Number.isFinite(value) ? clamp(value) : 50;
  } catch { return 50; }
}

export default function PageScrollButtons({ targetRef }) {
  const [top, setTop] = useState(readTop);
  const [dragging, setDragging] = useState(false);
  const hold = useRef({ timer: null, frame: null, active: false, suppressClick: false });
  const topRef = useRef(top);
  topRef.current = top;

  // Arrow keys scroll the page when no field has focus.
  useEffect(() => {
    const onKey = event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const tag = (event.target?.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || event.target?.isContentEditable) return;
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      const node = targetRef.current;
      if (!node) return;
      event.preventDefault();
      node.scrollBy({ top: (event.key === 'ArrowDown' ? 1 : -1) * 140, behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetRef]);

  useEffect(() => () => stopHold(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const page = direction => {
    const node = targetRef.current;
    if (node) node.scrollBy({ top: direction * Math.round(node.clientHeight * 0.4), behavior: 'smooth' });
  };

  function stopHold() {
    const state = hold.current;
    clearTimeout(state.timer);
    cancelAnimationFrame(state.frame);
    state.timer = null; state.frame = null;
    state.active = false;
  }

  const startHold = direction => {
    const state = hold.current;
    state.suppressClick = false;
    state.timer = setTimeout(() => {
      state.active = true;
      state.suppressClick = true;
      const tick = () => {
        const node = targetRef.current;
        if (!node || !state.active) return;
        node.scrollTop += direction * 16;
        state.frame = requestAnimationFrame(tick);
      };
      tick();
    }, 280);
  };

  const onPointerDown = direction => event => {
    if (event.button !== undefined && event.button !== 0) return;
    startHold(direction);
  };
  const endHold = () => stopHold();

  // Dragging the grip moves the whole pad along the right edge.
  const onGripDown = event => {
    event.preventDefault();
    const height = window.innerHeight || 1;
    const startY = event.clientY;
    const startTop = topRef.current;
    setDragging(true);
    const move = moveEvent => setTop(clamp(startTop + ((moveEvent.clientY - startY) / height) * 100));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDragging(false);
      try { localStorage.setItem(KEY, JSON.stringify(Math.round(topRef.current))); } catch { /* storage may be full or blocked */ }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const click = direction => () => {
    if (hold.current.suppressClick) { hold.current.suppressClick = false; return; }
    page(direction);
  };

  return <div className={`page-scroll${dragging ? ' dragging' : ''}`} role="group" aria-label="页面翻动" style={{ top: `${top}%` }}>
    <div className="page-scroll-grip" onPointerDown={onGripDown} role="presentation" title="拖动调整位置" aria-hidden="true"><span /></div>
    <button type="button" className="page-scroll-button" onPointerDown={onPointerDown(-1)} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold} onClick={click(-1)} aria-label="上翻">
      <Icon name="chevron" size={22} style={{ transform: 'rotate(-90deg)' }} /><span>上翻</span>
    </button>
    <button type="button" className="page-scroll-button" onPointerDown={onPointerDown(1)} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold} onClick={click(1)} aria-label="下翻">
      <Icon name="chevron" size={22} style={{ transform: 'rotate(90deg)' }} /><span>下翻</span>
    </button>
  </div>;
}
