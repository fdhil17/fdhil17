import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, duration } from '../scripts/lib/pacman-simulation.mjs';
import { palette, renderArena } from '../scripts/lib/pacman-renderer.mjs';

const grid = (w,h,count) => Array.from({length:w*h},(_,i)=>({x:Math.floor(i/h),y:i%h,count:count(i)}));
const coords = cell => cell.split(':').map(Number);
const distance = (a,b) => coords(a).reduce((sum,x,i)=>sum+Math.abs(x-coords(b)[i]),0);

test('empty, zero, sparse, and unreachable targets terminate',()=>{
  assert.deepEqual(simulate([]).tracks,[]);
  assert.deepEqual(simulate(grid(53,7,()=>0)).tracks,[]);
  const sparse=simulate(grid(12,7,i=>i===10?5:0));
  assert.equal(sparse.consumed.length,1);
  const unreachable=simulate([
    {x:0,y:0,count:0},{x:5,y:2,count:1},{x:5,y:3,count:0},{x:5,y:4,count:0},
  ]);
  assert.equal(unreachable.tracks[0].length,1);
  assert.equal(unreachable.consumed.length,0);
});

test('dense simulation is deterministic, adjacent, bounded and returns to origin',()=>{
  const days=grid(53,7,i=>i%4+1);
  const game=simulate(days);
  assert.deepEqual(game,simulate(days));
  assert(game.consumed.length>1);
  assert(duration>=30&&duration<=60);
  for(const track of game.tracks){
    assert(track.length<=145);
    assert.equal(track[0],track.at(-1));
    for(let i=1;i<track.length;i++) assert(distance(track[i],track[i-1])<=1);
  }
  for(const {cell,step} of game.consumed) assert.equal(cell,game.tracks[0][step]);
  assert.equal(new Set(game.consumed.map(x=>x.cell)).size,game.consumed.length);
});

test('a collision ends forward pursuit and rewinds without entering the collision cell',()=>{
  const game=simulate(grid(3,3,i=>i===5?1:0));
  assert.equal(game.collision,true);
  assert.deepEqual(game.tracks[0],['0:0','1:0','1:1','1:0','0:0']);
  assert.deepEqual(game.consumed,[]);
});

test('SVG uses palette, XML escaping, accurate cell metadata, and motion-free fallback',()=>{
  const days=grid(6,7,i=>i%5).map((day,i)=>({...day,date:'2026-01-'+String(i+1).padStart(2,'0'),level:day.count}));
  const svg=renderArena({start:'2026-01-01',end:'2026-02-11 & <end>',columns:6,days},simulate(days));
  for(const color of palette)assert(svg.includes(color));
  assert.match(svg,/2026-02-11 &amp; &lt;end&gt;/);
  assert.match(svg,/prefers-reduced-motion: reduce/);
  assert.equal((svg.match(/data-date=/g)||[]).length,42);
  assert.doesNotMatch(svg,/<(?:script|image|foreignObject)\b/);
  assert.match(svg,/@keyframes move-0/);
  assert.match(svg,/@keyframes visit-0/);
  assert.match(svg,/class="motion move-0" opacity="0"/);
});
