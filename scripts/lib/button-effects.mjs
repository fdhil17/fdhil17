import { bitmapRun, glyphDefs } from './bitmap-font.mjs';
import { seedOf } from './particles.mjs';

export function miniLcdFrame() {
  return '<g data-mini-lcd-frame="" aria-hidden="true" pointer-events="none">' +
    '<path d="M0 0H48V48H0Z" fill="#080808"/>' +
    '<g fill="none" stroke="#2A2A2A"><rect x="1.5" y="1.5" width="45" height="45"/>' +
    '<rect x="5.5" y="5.5" width="37" height="37"/></g>' +
    '<path d="M2 9V2h7 M39 2h7v7 M2 39v7h7 M39 46h7v-7" fill="none" stroke="#A3FF12"/>' +
    '</g>';
}

export function buttonSignal({name, width, height, index, icon}) {
  const interval = 42 + index * .41;
  const start = 7 + (seedOf(name) % 2100) / 100;
  const window = [['tear', 0, .16], ['lost', .16, .72], ['reconnecting', .72, 1.02], ['recovery', 1.02, 1.23]];
  const pct = seconds => (100 * (start + seconds) / interval).toFixed(6);
  const phases = window.map(([phase,from,to]) =>
    '.btn-' + phase + '{animation:btn-' + phase + ' ' + interval.toFixed(2) + 's step-end infinite}' +
    '@keyframes btn-' + phase + '{0%,' + pct(to) + '%,100%{opacity:0}' + pct(from) + '%{opacity:1}}'
  ).join('\n');
  const phase = (key, markup) => '<g data-button-phase="' + key + '" class="btn-' + key +
    '" opacity="0" pointer-events="none">' + markup + '</g>';
  const staticPixels = Array.from({length:icon ? 14 : 22}, (_, i) => {
    const n = seedOf(name + ':' + i);
    return '<rect x="' + (7 + n % (width - 19)) + '" y="' + (7 + (n >>> 13) % (height - 15)) +
      '" width="' + (2 + n % (icon ? 4 : 7)) + '" height="1"/>';
  }).join('');
  const noise = '<g class="btn-noise" fill="#E4E4E7" opacity=".48">' + staticPixels + '</g>';
  const messages = ['NO SIGNAL','RECONNECTING'];
  const scale = .72;
  const message = i => '<g data-signal-message="' + messages[i] + '" fill="' + (i ? '#A3FF12' : '#E4E4E7') + '">' +
    bitmapRun(messages[i], {x:width/2,y:height/2-10.5*scale,scale,align:'center'})
      .replaceAll('href="#bitmap-', 'href="#btn-status-') + '</g>';
  // At 48 px, a broken pixel trace stays legible without shrinking words into noise.
  const statusIcon = i => '<rect x="15" y="17" width="18" height="14" fill="#080808" opacity=".88"/>' +
    '<path d="' + (i ? 'M17 26h3l2-5h4l2 5h3' : 'M17 26h4v-5h3m2 5h5m-7 3 5-10') +
    '" stroke="' + (i ? '#A3FF12' : '#E4E4E7') + '" stroke-width="1.4" fill="none"/>';
  const disruption = i => '<rect x="6" y="6" width="' + (width-12) + '" height="' + (height-12) +
    '" fill="#080808" opacity="' + (icon ? '.49' : '.90') + '"/>' + noise + (icon ? statusIcon(i) : message(i));
  const tear = (x,y) => '<g clip-path="url(#fdhil-crt-bands)"><use href="#fdhil-crt-image" x="' + x + '" y="' + y + '"/></g>';
  return (icon ? '' : '<defs>' + glyphDefs(messages.join('')).replaceAll('id="bitmap-', 'id="btn-status-') + '</defs>') +
    '<style>' + phases + '\n.btn-noise{animation:btn-noise .16s steps(2,end) infinite alternate}' +
    '@keyframes btn-noise{to{transform:translate(3px,2px)}}\n' +
    '@media(prefers-reduced-motion:reduce){[data-button-signal]{display:none}[data-button-phase],.btn-noise{animation:none!important}}</style>' +
    '<g data-button-signal="' + (icon ? 'icon' : 'social') + '" data-button-interval="' + interval.toFixed(2) +
    '" data-button-start="' + start.toFixed(2) + '" aria-hidden="true" pointer-events="none">' +
    phase('tear',tear(icon ? 3 : 6,-1)) +
    phase('lost',disruption(0)) + phase('reconnecting',disruption(1)) +
    phase('recovery',tear(icon ? -3 : -5,1)) + '</g>';
}
