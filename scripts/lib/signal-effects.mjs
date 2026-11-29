import { bitmapRun, glyphDefs } from './bitmap-font.mjs';
import { seedOf } from './particles.mjs';

function visibility(name, from, to) {
  return '@keyframes ' + name + '{0%,' + to + '%,100%{opacity:0}' + from + '%{opacity:1}}';
}

export function signalEffects({name, width, height, inset}) {
  const interval = 35 + (seedOf(name) % 2900) / 100;
  const start = 6 + (seedOf(name + '-start') % 2400) / 100;
  const at = seconds => (100 * (start + seconds) / interval).toFixed(5);
  const phases = [
    ['static', .22, 1.83],
    ['lost', .32, 1.28],
    ['reconnecting', 1.28, 1.71],
    ['recovery', 1.71, 2.03],
  ];
  const status = ['NO SIGNAL','RECONNECTING...'];
  const scale = width > 500 ? 1.25 : 1;
  const noise = Array.from({length:58}, (_, i) => {
    const sample = seedOf(name + '-static-' + i);
    return '<rect x="' + (inset + sample % (width - 2 * inset - 12)) +
      '" y="' + (inset + (sample >>> 12) % (height - 2 * inset - 2)) +
      '" width="' + (1 + sample % 10) + '" height="1"/>';
  }).join('');
  const box = ' x="' + inset + '" y="' + inset + '" width="' + (width - 2 * inset) + '" height="' + (height - 2 * inset) + '"';
  const part = (state, body) => '<g data-signal-state="' + state + '" class="lcd-state lcd-' + state + '" opacity="0">' + body + '</g>';
  const styles = phases.map(([state,from,to]) => '.lcd-' + state + '{animation:lcd-' + state + ' ' +
    interval + 's step-end infinite}' + visibility('lcd-' + state,at(from),at(to))).join('\n');
  const pulse = (selector, state, from, to) => selector + '{animation:lcd-' + state + ' ' + interval +
    's step-end infinite}' + visibility('lcd-' + state,at(from),at(to));
  return '<defs>' + glyphDefs(status.join('')).replaceAll('id="bitmap-', 'id="lcd-status-') + '</defs>' +
    '<style>' + styles + pulse('.lcd-pretear','pretear',0,.22) +
    '@keyframes lcd-static-drift{to{transform:translate(11px,3px)}}' +
    '.lcd-static-noise{animation:lcd-static-drift .2s steps(3,end) infinite alternate}' +
    '@media (prefers-reduced-motion:reduce){.lcd-state,.lcd-pretear,.lcd-static-noise{animation:none;display:none}}' +
    '</style><g aria-hidden="true" data-signal-interval="' + interval + '" pointer-events="none">' +
    '<g class="lcd-pretear" opacity="0" clip-path="url(#fdhil-crt-bands)"><use href="#fdhil-crt-image" x="9" y="-1"/></g>' +
    part('static','<rect' + box + ' fill="#080808"/><g class="lcd-static-noise" fill="#8A8A8A" opacity=".25">' + noise + '</g>') +
    status.map((text, i) => part(phases[i+1][0], '<g fill="' + (i ? '#A3FF12' : '#E4E4E7') + '">' +
      bitmapRun(text, {x:width/2,y:height/2-11*scale,scale,align:'center'}).replaceAll('href="#bitmap-', 'href="#lcd-status-') + '</g>')).join('') +
    part('recovery','<g clip-path="url(#fdhil-crt-bands)"><use href="#fdhil-crt-image" x="-7" y="1"/></g>') +
    '</g>';
}
