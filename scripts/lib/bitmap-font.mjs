import { readFileSync } from 'node:fs';

const hero = readFileSync(new URL('../../assets/hero.svg', import.meta.url), 'utf8');
const paths = new Map([...hero.matchAll(/<path id="((?:terminal|glyph)-\d+)" d="([^"]+)"/g)]
  .map(([, id, d]) => [id,d]));
const supplements = {
 G:'0f10101311110f', J:'0702020212120c', Q:'0e11111115120d', Z:'1f01020408101f',
 j:'02000602020202120c', q:'00000f11110f010101', v:'00001111110a04', z:'00001f0204081f',
 2:'0e11010204081f', 3:'1f01010e01011f', 4:'1212121f020202', 5:'1f10101e01011e',
 6:'0e10101e11110e', 8:'0e11110e11110e', 9:'0e11110f01010e',
 ',':'0000000000060408', ';':'000c0c0000060408', '!':'04040404040004',
 '?':'0e110102040004', '[':'0e08080808080e', ']':'0e02020202020e', '<':'01020408040201',
 '+':'0004041f040400', '-':'0000001f000000', '=':'00001f001f0000',
 '(':'02040808080402', ')':'08040202020408', "'":'06060400000000',
 '"':'0a0a0a00000000', '&':'0c120c14120916', '*':'00150e1f0e1500',
 '_':'0000000000001f', '^':'040a1100000000', '|':'04040404040404',
 '\\':'10080402010000', '\u2026':'00000000001515', '\u2014':'0000001f000000', '\u2013':'0000000e000000',
 '\u20ac':'07101e101e1007', '\u00a3':'0609081e08081f', '\u00a5':'110a041f041f04',
};
export const escapeXml = value => String(value).replace(/[<>&"']/g, char =>
  ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;' })[char]);
export const unescapeXml = value => value.replace(/&(lt|gt|amp|quot|apos);/g, (_,name)=>
  ({lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"})[name]);
export const glyphId = char => 'bitmap-' + char.codePointAt(0);
export function glyph(char) {
  if (char===' ') return null;
  const code=char.codePointAt(0), native=paths.get('terminal-'+code), large=paths.get('glyph-'+code);
  if(native) return {d:native};
  if(large) return {d:large,transform:'scale(.4 .5)'};
  if(supplements[char])return {d:supplements[char].match(/../g).flatMap((row,y)=>
    Array.from({length:5},(_,x)=>parseInt(row,16)&(16>>x)?'M'+Number((x*2.4).toFixed(1))+' '+y*3+'h2.4v3h-2.4z':'')
  ).join(' ')};
  throw new Error('Unsupported bitmap glyph: U+'+code.toString(16).toUpperCase());
}
export function glyphDefs(chars) {
 return [...new Set(chars)].filter(c=>c!==' ').map(c=>{
  const {d,transform}=glyph(c);
  return '<path id="'+glyphId(c)+'" d="'+d+'"'+(transform?' transform="'+transform+'"':'')+'/>';
 }).join('\n');
}
export function measure(text,{scale=1,spacing=3}={}) {
 const length=[...text].length;
 return length?((length-1)*(12+spacing)+12)*scale:0;
}
export function wrap(text,maxWidth,options={}) {
 const result=[];
 for (const paragraph of text.split('\n')){
  let row='';
  for(const word of paragraph.trim().split(/\s+/)){
   const next=row?row+' '+word:word;
   if(measure(next,options)>maxWidth&&row){result.push(row);row=word;}
   else row=next;
  }
  result.push(row);
 }
 return result;
}
export function bitmapRun(text,{x=0,y=0,scale=1,spacing=3,align='left',lineHeight=27}={}) {
 const runs=text.split('\n').map((line,index)=>{
  const width=measure(line,{scale,spacing});
  const start=x-(align==='right'?width:align==='center'?width/2:0);
  const uses=[...line].map((char,i)=>{
   if(char===' ')return '';
   glyph(char);
   return '<use href="#'+glyphId(char)+'" x="'+i*(12+spacing)+'"/>';
  }).join('');
  return '<g transform="translate('+Number(start.toFixed(3))+' '+Number((y+index*lineHeight).toFixed(3))+') scale('+scale+')">'+uses+'</g>';
 });
 return runs.join('');
}
