// Feature detection for old WebViews (Android 6 / Chrome 52). Adds html classes that the
// fallback rules in legacy.css and the generated rules from scripts/legacy-css.mjs are scoped to.
// Modern browsers pass every check and receive no fallback class.

function supportsCss(property, value) {
  try {
    return Boolean(window.CSS && typeof window.CSS.supports === 'function' && window.CSS.supports(property, value));
  } catch {
    return false;
  }
}

// Flex gap is not the same feature as grid gap (Chrome 66) and arrived for flex only in Chrome 84,
// so it is measured rather than inferred from CSS.supports('gap', ...).
function supportsFlexGap(doc) {
  const probe = doc.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;display:flex;gap:10px;width:100px;';
  const first = doc.createElement('div');
  const second = doc.createElement('div');
  first.style.cssText = 'width:10px;height:1px;';
  second.style.cssText = 'width:10px;height:1px;';
  probe.appendChild(first);
  probe.appendChild(second);
  (doc.body || doc.documentElement).appendChild(probe);
  const gap = second.getBoundingClientRect().left - first.getBoundingClientRect().right;
  probe.parentNode.removeChild(probe);
  return Math.round(gap) === 10;
}

export function markLegacyFeatures(doc = document) {
  const root = doc.documentElement;
  if (!supportsCss('display', 'grid')) root.classList.add('no-grid');
  if (!supportsCss('aspect-ratio', '1 / 1')) root.classList.add('no-aspect');
  try {
    if (!supportsFlexGap(doc)) root.classList.add('no-flex-gap');
  } catch {
    root.classList.add('no-flex-gap');
  }
}
