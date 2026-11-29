import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withCrt } from '../scripts/lib/crt-effects.mjs';

const image = '<svg viewBox="0 0 960 180"><defs></defs><path d="M0 2h25"/></svg>';
const make = name => withCrt(image, {name, width:960, height:180, fullSignal:true, count:12});

test('LCD has two matrix axes and deterministic moving particles', () => {
  const svg = make('hero');
  assert.match(svg, /data-lcd-matrix/);
  assert.match(svg, /data-particle="11"/);
  assert.match(svg, /@keyframes lcd-drift/);
  assert.equal(svg, make('hero'));
});

test('full interruptions have independently timed static and recovery states', () => {
  const interval = svg => svg.match(/data-signal-interval="([^"]+)"/)?.[1];
  const svg = make('hero');
  assert(+interval(svg) >= 35 && +interval(svg) <= 65);
  assert.notEqual(interval(svg), interval(make('about')));
  assert.match(svg, /data-signal-state="static"/);
  assert.match(svg, /data-signal-state="reconnecting"/);
  assert.match(svg, /data-signal-state="recovery"/);
});

test('shared reduced-motion rule disables inherited component animations', () => {
  assert.match(make('hero'), /@media[^}]+\*\s*\{\s*animation:none!important/);
});

test('README displays 57 standalone assets with independent technology links', async () => {
  const root = new URL('../',import.meta.url);
  const readme = await readFile(new URL('README.md',root),'utf8');
  const assets = [...readme.matchAll(/src="\.\/(assets\/[^"]+\.svg)"/g)].map(([,path])=>path);
  assert.equal(new Set(assets).size,57);
  const links = [...readme.matchAll(/<a href="(https:[^"]+)"><img src="\.\/(assets\/tech\/[^"]+)" width="48" height="48" alt="[^"]+"><\/a>/g)];
  assert.equal(links.length,34);
  assert.equal(new Set(links.map(([,url])=>url)).size,34);
  const intervals = [];
  for (const asset of assets) {
    const svg = await readFile(new URL(asset,root),'utf8');
    assert.match(svg,/data-particle=.*lcd-particle/,asset);
    assert.match(svg,/@keyframes lcd-drift/,asset);
    assert.match(svg,/prefers-reduced-motion/,asset);
    assert.doesNotMatch(svg,/<(?:text|script|foreignObject)\b/,asset);
    if (asset.endsWith('-heading.svg')) assert.doesNotMatch(svg,/data-lcd-matrix/,asset);
    else assert.match(svg,/data-lcd-matrix/,asset);
    if (asset.startsWith('assets/projects/') && !asset.endsWith('/view-all.svg')) {
      assert.match(svg,/viewBox="0 0 460 280"/,asset);
    }
    const interval = svg.match(/data-signal-interval="([^"]+)"/)?.[1];
    if (interval) intervals.push(interval);
  }
  assert.equal(intervals.length,9);
  assert.equal(new Set(intervals).size,9);
});

test('all 39 linked buttons have independent click-through signal phases', async () => {
  const root = new URL('../',import.meta.url);
  const readme = await readFile(new URL('README.md',root),'utf8');
  const paths = [...readme.matchAll(/<a href="[^"]+"><img src="\.\/(assets\/(?:tech|socials)\/[^"]+\.svg)"/g)].map(match=>match[1]);
  assert.equal(paths.length,39);
  const intervals = new Set();
  for (const path of paths) {
    const svg = await readFile(new URL(path,root),'utf8');
    assert.match(svg,/data-button-signal="(?:social|icon)"[^>]*pointer-events="none"/,path);
    assert.match(svg,/data-button-phase="lost"/,path);
    assert.match(svg,/data-button-phase="reconnecting"/,path);
    assert.match(svg,/data-button-phase="recovery"/,path);
    intervals.add(svg.match(/data-button-interval="([^"]+)"/)?.[1]);
    if (path.startsWith('assets/tech/')) assert.match(svg,/data-mini-lcd-frame/,path);
    else assert.match(svg,/data-signal-message="NO SIGNAL"/,path);
  }
  assert.equal(intervals.size,39);
});

test('the published arena keeps a full real calendar and active V3 effects', async () => {
  const arena = await readFile(new URL('../assets/contributions/pacman.svg',import.meta.url),'utf8');
  assert.match(arena,/data-calendar="public"/);
  const dates = new Set([...arena.matchAll(/data-date="([\d-]+)" data-count="\d+"/g)].map(([,date])=>date));
  assert(dates.size >= 365 && dates.size <= 366);
  assert.match(arena,/data-signal-state="recovery"/);
});

test('footer signal loss stays hidden until gameplay and GAME OVER finish', () => {
  const svg = withCrt(image,{name:'footer',width:960,height:180});
  assert.match(svg,/\.lcd-power-message\{animation:lcd-loss 19s step-end infinite\}/);
});
