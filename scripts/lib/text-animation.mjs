import { footerCycle, footerGameOver } from './footer-timeline.mjs';
import { bitmapRun, escapeXml, glyphDefs, glyphId, measure, unescapeXml } from './bitmap-font.mjs';

export const noise = '01X#%$@!?/[]<>';
const hash = value => [...value].reduce((n,c)=>Math.imul(n^c.codePointAt(0),16777619)>>>0,2166136261);
const attribute = (attrs,key) => attrs.match(new RegExp('(?:^|\\s)'+key+'="([^"]*)"'))?.[1];
const alpha = c => /[A-Za-z]/.test(c);

export function decodeFrames(chars, {seed=1, mode='sequential', preserveDigits=false, frames=4}={}) {
  const order=chars.map((_,i)=>i);
  if(mode==='reverse')order.reverse();
  if(mode==='localized') order.sort((a,b)=>hash(seed+':'+a)-hash(seed+':'+b));
  return Array.from({length:frames},(_,frame)=>{
    const resolved=new Set(order.slice(0,Math.floor(order.length*frame/frames)));
    return chars.map((char,i)=>{
      if(char===' '||(preserveDigits&&!alpha(char))||resolved.has(i))return char;
      if(mode==='typing'||mode==='pixel'||mode==='staggered')return '';
      if(mode==='localized'&&order.indexOf(i)>Math.max(1,Math.floor(chars.length/4)))return char;
      return noise[(hash(seed+':'+i)%noise.length+frame*5)%noise.length];
    });
  });
}

export function animateTypography(input,{name='arcade',footer=false,numeric=false}={}){
  if(input.includes('id="bitmap-decoder"'))throw new Error('Bitmap animation already applied');
  let svg=input, sequence=0;
  const used=new Set();
  const styles=[];
  const base=hash(name);
  const transform=(original,chars,draw,{mode='sequential',timing,preserveDigits=numeric}={})=>{
    if(!chars.some(alpha))return original;
    const i=sequence++;
    const id='bm-'+i;
    const [period,start,duration]=timing??[11+(base%650)/100+(i%5)*.23,.18+(i%7)*.21,mode==='localized'?.32:chars.length>19?.68:.38+(i%4)*.09];
    const fraction=time=>+(100*time/period).toFixed(5);
    const begin=fraction(start),end=fraction(start+duration);
    styles.push('.'+id+'-real{animation:'+id+'-real '+period+'s step-end infinite}',
      '@keyframes '+id+'-real{0%{visibility:visible}'+begin+'%{visibility:hidden}'+end+'%,100%{visibility:visible}}');
    const frames=decodeFrames(chars,{seed:hash(name+':'+i),preserveDigits,mode});
    return '<g data-decode="'+mode+'" data-interval="'+period+'" data-duration="'+duration+'"><g class="'+id+'-real bm-animate">'+original+'</g>'+
      frames.map((row,n)=>{
        const key=id+'-f'+n,a=fraction(start+n*duration/frames.length),b=fraction(start+(n+1)*duration/frames.length);
        styles.push('.'+key+'{animation:'+key+' '+period+'s step-end infinite}',
          '@keyframes '+key+'{0%{visibility:hidden}'+a+'%{visibility:visible}'+b+'%,100%{visibility:hidden}}');
        return '<g class="'+key+' bm-animate" visibility="hidden" aria-hidden="true">'+draw(row)+'</g>';
      }).join('')+'</g>';
  };
  // Upgrade runs that already use the original vector glifs without moving them.
  svg=svg.replace(/<g\b([^<>]*)>((?:\s*<use\b[^<>]*\/>\s*)+)<\/g>/g,(whole,attrs,body)=>{
    const slots=[...body.matchAll(/<use\b([^<>]*)\/>/g)].map(([,props])=>{
      const ref=attribute(props,'href');
      const m=ref?.match(/^#(glyph|terminal)-(\d+|[A-Z])$/);
      return m ? {char:/^\d+$/.test(m[2])?String.fromCodePoint(+m[2]):m[2],ref,x: +(attribute(props,'x')??0)}:null;
    });
    if(!slots.length||slots.some(x=>!x))return whole;
    if(name==='hero'&&slots.some(x=>x.ref.startsWith('#glyph-')))return whole; // Keep the existing name decoder.
    if(footer&&body.includes('exit-letter'))return whole;
    const existing=attribute(attrs,'transform')??'';
    const gap=slots[1]?.x-slots[0]?.x||15;
    const social=slots.some(x=>/^#glyph-[A-Z]$/.test(x.ref));
    const title=slots.map(s=>s.char).join('');
    const gameOver=footer&&title==='GAMEOVER';
    const isChase=footer&&body.includes('chase-glyph');
    const timing=gameOver?[footerCycle,footerGameOver+.03,.56]:isChase?[footerCycle,1.62,.74]:footer?[footerCycle,.95,.62]:undefined;
    const draw=row=>'<g transform="'+escapeXml(existing)+'" fill="'+escapeXml(attribute(attrs,'fill')??'#E4E4E7')+'">'+
      row.map((c,i)=>{
        if(!c)return '';
        if(c===slots[i].char)return '<use href="'+slots[i].ref+'" x="'+slots[i].x+'"/>';
        used.add(c);
        return '<use href="#'+glyphId(c)+'" transform="translate('+slots[i].x+' 0)'+(social?' scale(.75 .62)':gap>25?' scale(2)':'')+'"/>';
      }).join('')+'</g>';
    return transform(whole,slots.map(s=>s.char),draw,{mode:sequence%3===0?'reverse':'sequential',timing});
  });
  svg=svg.replace(/<text\b([^<>]*)>([^<>]*)<\/text>/g,(whole,attrs,value)=>{
    const text=unescapeXml(value);
    const x=+(attribute(attrs,'x')??0),y=+(attribute(attrs,'y')??0);
    const size=+(attribute(attrs,'font-size')??(name==='about'?24:name==='tech'?26:20));
    const fill=attribute(attrs,'fill');
    const align=({'middle':'center','end':'right'})[attribute(attrs,'text-anchor')]??'left';
    const max=name==='stats'||name==='languages'?Math.min(428, Math.max(30,fill==='#8A8A8A'?426:align==='left'&&attribute(attrs,'font-size')==='17'?226:420)):
      name==='contribution'?460:name.startsWith('project')?411:590;
    let scale=size/24;
    if(measure(text,{scale})>max)scale*=max/measure(text,{scale});
    scale=Number(scale.toFixed(4));
    if (name==='contribution'&&text.length<=3&&x>780)scale=Math.min(scale,.66);
    const rowAttrs=attrs.replace(/\s(?:x|y|font-size|text-anchor|font-weight|letter-spacing)="[^"]*"/g,'');
    const options={x,y:y-scale*21,scale,align};
    const draw=chars=>{
      const line=chars.map(c=>c||' ').join('');
      for(const ch of line) used.add(ch);
      return '<g'+(fill?' fill="'+escapeXml(fill)+'"':'')+'>'+bitmapRun(line,options)+'</g>';
    };
    const stable='<g'+rowAttrs+' aria-label="'+escapeXml(text)+'">'+draw([...text])+'</g>';
    if((name==='stats'||name==='languages')&&(/^[\d,.%]+$/.test(text)||text==='N/A'))return stable;
    if(/decode-text/.test(attrs))return stable;
    const mode=name==='about'?(sequence%4===1?'localized':'typing'):name.startsWith('project')&&text.length>26?'localized':
      sequence%3===0?'reverse':'sequential';
    return transform(stable,[...text],draw,{mode});
  });
  svg=svg.replace(/\sfont-family="[^"]*"/g,'').replace(/\sfont-size="[^"]*"/g,'');
  const style='<style id="bitmap-decoder">'+styles.join('\n')+
    '\n@media (prefers-reduced-motion: reduce) { .bm-animate {animation:none!important} }</style>';
  const defs='<defs>'+glyphDefs(used)+'</defs>';
  const boundary=svg.indexOf('</defs>')+'</defs>'.length;
  if(boundary<'</defs>'.length)throw new Error('Missing SVG defs');
  return svg.slice(0,boundary)+'\n'+defs+'\n'+style+'\n'+svg.slice(boundary);
}
