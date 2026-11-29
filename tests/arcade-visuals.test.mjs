import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withCrt } from '../scripts/lib/crt-effects.mjs';
import { footerCycle, footerGameOver, passes, biteTime } from '../scripts/lib/footer-timeline.mjs';

test('CRT overlay contains clipped displacement and an animation-free default', () => {
  const image='<svg viewBox="0 0 960 180"><defs></defs><path d="M0 2h25"/></svg>';
  const svg=withCrt(image,{width:960,height:180});
  assert.match(svg,/clip-path="url\(#fdhil-crt-bands\)"/);
  assert.match(svg,/translate\(7px,-1px\)/);
  assert.match(svg,/signal-slice[^>]*opacity="0"/);
  assert.match(svg,/prefers-reduced-motion: reduce/);
  assert.match(svg,/href="#fdhil-crt-image"/);
});

test('all footer message glyphs are consumed once in directional hit order', async () => {
  const svg=await readFile(new URL('../assets/footer.svg',import.meta.url),'utf8');
  const groups=[0,1].map(i=>[...svg.matchAll(new RegExp('data-bite="([\\d.]+)" data-center="([\\d.]+)" style="--eat:line-'+i+'-glyph-\\d+"','g'))]);
  assert.deepEqual(groups.map(g=>g.length),[16,21]);
  for(const [i, group] of groups.entries()){
    const pass = passes[i];
    for(const [,time,center] of group) {
      assert(Math.abs(+time - biteTime(pass,+center)) < .00001);
      assert(+time >= pass.start && +time <= pass.end);
    }
    assert(group.slice(1).every((m,j)=>(+m[1]-+group[j][1])*pass.direction>0));
  }
  assert.equal(passes[0].to,passes[1].from);
  assert(passes[1].end<footerGameOver&&footerGameOver<footerCycle);
  assert.match(svg,/class="game-over" opacity="0"/);
});
