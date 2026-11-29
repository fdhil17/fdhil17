import test from 'node:test';
import assert from 'node:assert/strict';
import { glyph, measure, wrap, bitmapRun, escapeXml } from '../scripts/lib/bitmap-font.mjs';
import { animateTypography, decodeFrames, noise } from '../scripts/lib/text-animation.mjs';

test('bitmap geometry covers the arcade alphabet and rejects unsupported characters',()=>{
 const supported='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 '+noise+'-.,:;_&()=+';
 for(const char of supported)assert(char===' '?glyph(char)===null:glyph(char).d.length>0,char);
 assert.throws(()=>glyph('\u{1F600}'),/Unsupported bitmap glyph/);
 assert.equal(escapeXml('<<&">'), '&lt;&lt;&amp;&quot;&gt;');
});
test('bitmap geometry supports spacing, wrapping and alignment',()=>{
 assert.equal(measure('AB'),27);
 assert.equal(measure('AB',{spacing:4,scale:2}),56);
 assert.deepEqual(wrap('AB CD EF',30),['AB','CD','EF']);
 assert.match(bitmapRun('AB',{x:100,align:'right'}),/translate\(73 0\)/);
 assert.match(bitmapRun('AB',{x:100,align:'center'}),/translate\(86\.5 0\)/);
 assert.match(bitmapRun('AB\nCD',{lineHeight:32}),/translate\(0 32\)/);
});
test('noise is seeded, changes across phases and preserves factual digits',()=>{
 const chars=[...'Date 2026'];
 const frames=decodeFrames(chars,{mode:'reverse',preserveDigits:true});
 assert.deepEqual(frames,decodeFrames(chars,{mode:'reverse',preserveDigits:true}));
 assert(frames.every(r=>r.slice(-4).join('')==='2026'));
 assert.notEqual(frames[0].join(''),frames[1].join(''));
 assert(frames[0].slice(0,4).every(c=>noise.includes(c)));
});
test('runtime-independent SVG keeps real values and accessible text',()=>{
 const svg=animateTypography('<svg><title>42.31%</title><defs></defs><text x="7" y="24">Label</text><text x="70" y="24">42.31%</text></svg>',{name:'languages',numeric:true});
 assert(!svg.includes('<text '));
 assert(svg.includes('aria-label="42.31%"'));
 assert.equal((svg.match(/data-decode=/g)||[]).length,1);
 assert.match(svg,/<title>42\.31%<\/title>/);
 assert.match(svg,/prefers-reduced-motion: reduce/);
});
