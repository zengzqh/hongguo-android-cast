import assert from 'node:assert/strict';
import { test } from 'node:test';
import postcss from 'postcss';
import legacyCss from '../scripts/legacy-css.mjs';

const run = css => postcss([legacyCss()]).process(css, { from: undefined }).then(result => result.css);

test('grid containers get a scoped flex-wrap fallback with computed widths', async () => {
  const out = await run('.g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 5px}');
  assert.match(out, /html\.no-grid \.g\{display:flex;flex-wrap:wrap;gap:0;margin-right:-5px\}/);
  assert.match(out, /html\.no-grid \.g > \*\{[^}]*width:calc\(100%\/3 - 5px - 0\.05px\)[^}]*margin:0 5px 10px 0\}/);
});

test('override rules inside a media query reuse the base column gap', async () => {
  const out = await run('.g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 5px}@media (max-width:600px){.g{grid-template-columns:repeat(2,minmax(0,1fr))}}');
  assert.match(out, /@media \(max-width:600px\)[\s\S]*html\.no-grid \.g > \*\{[^}]*width:calc\(100%\/2 - 5px - 0\.05px\)[^}]*margin:0 5px 10px 0/);
});

test('mixed tracks position children by index', async () => {
  const out = await run('.d{display:grid;grid-template-columns:120px minmax(0,1fr);gap:20px}');
  assert.match(out, /html\.no-grid \.d > :nth-child\(1\)\{[^}]*width:120px/);
  assert.match(out, /html\.no-grid \.d > :nth-child\(2\)\{[^}]*margin-left:20px/);
});

test('flex gap becomes sibling margins and respects column direction', async () => {
  const row = await run('.r{display:flex;gap:8px}');
  assert.match(row, /html\.no-flex-gap \.r > \* \+ \*\{margin-left:8px\}/);
  const column = await run('.c{display:flex;flex-direction:column;gap:6px}');
  assert.match(column, /html\.no-flex-gap \.c > \* \+ \*\{margin-top:6px\}/);
});

test('aspect-ratio boxes get a padding-bottom fallback and keyframes are ignored', async () => {
  const out = await run('.p{aspect-ratio:3/4}@keyframes k{from{display:grid}to{display:grid}}');
  assert.match(out, /html\.no-aspect \.p\{height:0;padding-bottom:133\.3333%\}/);
  assert.doesNotMatch(out, /no-grid/);
});
