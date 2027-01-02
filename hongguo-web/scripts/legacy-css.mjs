// PostCSS plugin that adds layout fallbacks for WebViews without CSS grid, flex gap or
// aspect-ratio (Android 6 ships a WebView around Chrome 52). Every generated rule is scoped to a
// class that src/legacy-features.js adds to <html> only when the browser lacks the feature, so
// modern browsers never receive these rules in effect.
//
//   html.no-grid        display:grid containers -> flex-wrap rows with computed widths
//   html.no-flex-gap    flex containers with gap -> margins between siblings
//   html.no-aspect      aspect-ratio boxes -> padding-bottom boxes
//
// Rules whose fallback depends on children (detail cover, player stage, poster art) are written
// by hand in src/legacy.css.

const PX = /^(-?\d+(?:\.\d+)?)px$|^(0)$/;
const px = value => {
  const match = PX.exec(String(value).trim());
  return match ? Number(match[1] ?? match[2]) : null;
};

// gap: "row col" | "value"; returns null when a unit other than px is used
function parseGap(value) {
  const parts = String(value).trim().split(/\s+/);
  const row = px(parts[0]);
  const col = px(parts[1] ?? parts[0]);
  return row == null || col == null ? null : { row, col };
}

function declarations(rule) {
  const map = {};
  for (const node of rule.nodes || []) {
    if (node.type === 'decl') map[node.prop.toLowerCase()] = node.value.trim();
  }
  return map;
}

const splitSelectors = selector => selector.split(',').map(part => part.trim()).filter(Boolean);
// html.<cls> .a, html.<cls> .b  (suffix appended to each selector, e.g. ' > *')
const scoped = (cls, selector, suffix = '') => splitSelectors(selector).map(part => `html.${cls} ${part}${suffix}`).join(',');

// Grid column template -> homogeneous column count, or null for mixed tracks.
function homogeneousColumns(template) {
  const normalized = template.replace(/,\s+/g, ',').trim();
  const repeated = /^repeat\((\d+),(?:minmax\(0,1fr\)|1fr)\)$/.exec(normalized);
  if (repeated) return Number(repeated[1]);
  if (/^(?:minmax\(0,1fr\)|1fr)$/.test(normalized)) return 1;
  return null;
}

export default function legacyCss() {
  return {
    postcssPlugin: 'hongguo-legacy-css',
    OnceExit(root) {
      const rules = [];
      root.walkRules(rule => {
        if (rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
        rules.push(rule);
      });

      // Column gaps of grid containers by selector, so that override rules (e.g. inside a media
      // query that only changes grid-template-columns) reuse the gap of the base rule.
      const baseGap = new Map();
      for (const rule of rules) {
        const decl = declarations(rule);
        if (decl.display === 'grid' && decl.gap) {
          const gap = parseGap(decl.gap);
          if (gap) baseGap.set(rule.selector, gap);
        }
      }

      for (const rule of rules) {
        const decl = declarations(rule);
        const selector = rule.selector;
        const generated = [];

        // Grid containers (display:grid in the base rule) and grid overrides (columns only).
        // Fallback containers reset `gap` so a browser that honours flex gap does not double the spacing.
        const columns = decl['grid-template-columns'];
        if (decl.display === 'grid' || (columns && !decl.display)) {
          const gap = decl.gap ? parseGap(decl.gap) : baseGap.get(selector) || { row: 0, col: 0 };
          if (gap) {
            if (columns) {
              const count = homogeneousColumns(columns);
              if (count != null) {
                const N = count;
                const row = gap.row;
                const col = N === 1 ? 0 : gap.col;
                const align = /start/.test(decl['align-items'] || '') ? 'flex-start' : '';
                // Negative right margin on the container makes N slots of (100% / N) fit exactly
                // inside the visible width; every item then carries a right margin of `col`.
                generated.push(`${scoped('no-grid', selector)}{display:flex;flex-wrap:wrap;gap:0;margin-right:${-col}px${align ? `;align-items:${align}` : ''}}`);
                generated.push(`${scoped('no-grid', selector, ' > *')}{box-sizing:border-box;min-width:0;flex:0 0 auto;width:calc(100%/${N} - ${col}px - 0.05px);margin:0 ${col}px ${row}px 0}`);
              } else {
                // Mixed tracks such as "120px minmax(0,1fr)": position children by index.
                const tracks = columns.replace(/,\s+/g, ',').trim().split(/\s+/);
                generated.push(`${scoped('no-grid', selector)}{display:flex;flex-wrap:nowrap;gap:0;margin-right:0;align-items:${/start/.test(decl['align-items'] || '') ? 'flex-start' : 'stretch'}}`);
                tracks.forEach((track, index) => {
                  const n = index + 1;
                  const fixed = px(track);
                  const base = scoped('no-grid', selector, ` > :nth-child(${n})`);
                  const spacing = index === 0 ? '' : `;margin-left:${gap.col}px`;
                  if (fixed != null) generated.push(`${base}{box-sizing:border-box;flex:0 0 ${fixed}px;width:${fixed}px${spacing}}`);
                  else generated.push(`${base}{box-sizing:border-box;flex:1 1 0;min-width:0${spacing}}`);
                });
              }
            } else {
              // Grid without column tracks: centered single item or a vertical stack.
              if (/center/.test(decl['place-items'] || decl['align-items'] || '')) {
                generated.push(`${scoped('no-grid', selector)}{display:flex;align-items:center;justify-content:center}`);
              } else {
                generated.push(`${scoped('no-grid', selector)}{display:flex;flex-direction:column}`);
                if (gap.row) generated.push(`${scoped('no-grid', selector, ' > * + *')}{margin-top:${gap.row}px}`);
              }
            }
          }
        }

        // Flex containers with gap: margins between siblings.
        if ((decl.display === 'flex' || decl.display === 'inline-flex') && decl.gap) {
          const gap = parseGap(decl.gap);
          if (gap) {
            const vertical = /column/.test(decl['flex-direction'] || '');
            generated.push(
              vertical
                ? `${scoped('no-flex-gap', selector, ' > * + *')}{margin-top:${gap.row}px}`
                : `${scoped('no-flex-gap', selector, ' > * + *')}{margin-left:${gap.col}px}`,
            );
          }
        }

        // aspect-ratio on plain boxes (grid boxes are handled in legacy.css).
        if (decl['aspect-ratio'] && decl.display !== 'grid') {
          const match = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(decl['aspect-ratio']);
          if (match) {
            const percent = (Number(match[2]) / Number(match[1]) * 100).toFixed(4);
            generated.push(`${scoped('no-aspect', selector)}{height:0;padding-bottom:${percent}%}`);
          }
        }

        let anchor = rule;
        for (const css of generated) {
          anchor.after(css);
          anchor = anchor.next();
        }
      }
    },
  };
}
