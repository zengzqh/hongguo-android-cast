import React, { useEffect } from 'react';
import Icon from './icons.jsx';

// On-screen page scroll for TV browsers driven by a cursor or remote: the wheel is not available there,
// and the thin scrollbar is hard to grab. Arrow keys scroll the same container when no field has focus.
export default function PageScrollButtons({ targetRef }) {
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

  const step = direction => {
    const node = targetRef.current;
    if (node) node.scrollBy({ top: direction * Math.round(node.clientHeight * 0.8), behavior: 'smooth' });
  };

  return <div className="page-scroll" role="group" aria-label="页面翻动">
    <button type="button" className="page-scroll-button" onClick={() => step(-1)} aria-label="上翻"><Icon name="chevron" size={22} style={{ transform: 'rotate(-90deg)' }} /><span>上翻</span></button>
    <button type="button" className="page-scroll-button" onClick={() => step(1)} aria-label="下翻"><Icon name="chevron" size={22} style={{ transform: 'rotate(90deg)' }} /><span>下翻</span></button>
  </div>;
}
