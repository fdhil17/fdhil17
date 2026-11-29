import { bitmapRun, glyphDefs } from './bitmap-font.mjs';
import { footerCycle, footerPower } from './footer-timeline.mjs';
import { particles, particleStyles } from './particles.mjs';
import { signalEffects } from './signal-effects.mjs';

export function lcdLayers({name, width, height, inset, count, transparent, fullSignal}) {
  const area = 'x="' + inset + '" y="' + inset + '" width="' + (width-2*inset) + '" height="' + (height-2*inset) + '"';
  const pitch = width >= 640 ? 5 : 4;
  const grid = transparent ? '' :
    '<defs><pattern id="fdhil-lcd-matrix" width="' + pitch + '" height="' + pitch + '" patternUnits="userSpaceOnUse">' +
    '<path d="M0 0H' + pitch + '" stroke="#E4E4E7" opacity=".065"/><path d="M0 0V' + pitch +
    '" stroke="#A3FF12" opacity=".065"/></pattern></defs><rect data-lcd-matrix="" ' + area +
    ' fill="url(#fdhil-lcd-matrix)" aria-hidden="true" pointer-events="none"/>' +
    '<defs><linearGradient id="fdhil-lcd-reflection" x2="0" y2="1"><stop stop-color="#E4E4E7" stop-opacity=".045"/>' +
    '<stop offset=".14" stop-color="#E4E4E7" stop-opacity="0"/></linearGradient></defs>' +
    '<rect ' + area + ' fill="url(#fdhil-lcd-reflection)" aria-hidden="true" pointer-events="none"/>';
  return grid + '<style>' + particleStyles + '</style>' + particles({name,width,height,count,transparent}) +
    (fullSignal ? signalEffects({name,width,height,inset}) : '') +
    (name === 'hero' || name === 'footer' ? powerSequence({name,width,height,inset,area}) : '');
}

function powerSequence({name,width,height,inset,area}) {
  const opening = name === 'hero';
  const timeline = opening ? '1.45s ease-out both' : footerCycle + 's linear infinite';
  const pct = seconds => (seconds / footerCycle * 100).toFixed(5) + '%';
  const [collapseStart, collapseEnd] = footerPower.collapse.map(pct);
  const [lossStart, lossEnd] = footerPower.signalLost.map(pct);
  const [dimStart, dimEnd] = footerPower.dim.map(pct);
  const [tearStart, tearEnd] = opening ? ['44%', '57%'] : footerPower.tear.map(pct);
  const shutter = opening
    ? '0%,19%{transform:scaleY(1)}57%,100%{transform:scaleY(0)}'
    : '0%,' + collapseStart + ',100%{transform:scaleY(0)}' + collapseEnd + ',99.99%{transform:scaleY(1)}';
  const line = opening
    ? '0%{opacity:0;transform:scaleX(.05)}12%{opacity:.8;transform:scaleX(.92)}33%{opacity:.62}58%,100%{opacity:0}'
    : '0%,95.9%,100%{opacity:0}' + collapseEnd + '{opacity:.8;transform:scaleX(1)}' + pct(footerPower.lineEnds) + '{opacity:0;transform:scaleX(.12)}';
  const dim = opening ? '0%,33%{opacity:.32}62%,100%{opacity:0}' :
    '0%,' + dimStart + ',100%{opacity:0}' + dimEnd + ',99.99%{opacity:.72}';
  const message = 'SIGNAL LOST';
  const powerTear = '.lcd-power-tear{animation:lcd-power-tear ' + (opening ? '1.45s step-end both' : footerCycle + 's step-end infinite') +
    '}@keyframes lcd-power-tear{0%,' + tearEnd + ',100%{opacity:0}' + tearStart + '{opacity:.82}}';
  return '<style>.lcd-shutter{transform-box:fill-box;animation:lcd-shutter ' + timeline + '}' +
    '.lcd-shutter-top{transform-origin:top}.lcd-shutter-bottom{transform-origin:bottom}' +
    '.lcd-power-line{transform-box:fill-box;transform-origin:center;animation:lcd-power-line ' + timeline + '}' +
    '.lcd-dim{animation:lcd-dim ' + timeline + '}' +
    powerTear + '@keyframes lcd-shutter{' + shutter + '}@keyframes lcd-power-line{' + line + '}@keyframes lcd-dim{' + dim + '}' +
    (opening ? '' : '.lcd-power-message{animation:lcd-loss ' + footerCycle + 's step-end infinite' +
      '}@keyframes lcd-loss{0%,' + lossEnd + ',100%{opacity:0}' + lossStart + '{opacity:1}}' +
      '.lcd-particle{animation-name:lcd-drift,lcd-particle-fade;animation-duration:var(--drift),' + footerCycle +
      's;animation-delay:var(--phase),0s}@keyframes lcd-particle-fade{0%,90%,100%{fill-opacity:1}94%,99.99%{fill-opacity:0}}') +
    '@media(prefers-reduced-motion:reduce){[data-lcd-power]{display:none}.lcd-particle{animation:none}}' +
    '</style><g data-lcd-power="' + (opening ? 'on' : 'off') + '" aria-hidden="true" pointer-events="none">' +
    '<g class="lcd-power-tear" opacity="0" clip-path="url(#fdhil-crt-bands)"><use href="#fdhil-crt-image" x="8" y="-1"/></g>' +
    '<rect class="lcd-dim" ' + area + ' fill="#080808" opacity="0"/>' +
    (opening ? '' : '<defs>' + glyphDefs(message).replaceAll('id="bitmap-', 'id="lcd-power-') +
      '</defs><g class="lcd-power-message" fill="#A3FF12" opacity="0"><rect x="' + (width/2-103) +
      '" y="' + (height/2-19) + '" width="206" height="38" fill="#080808"/>' +
      bitmapRun(message,{x:width/2,y:height/2-10,align:'center'}).replaceAll('href="#bitmap-', 'href="#lcd-power-') + '</g>') +
    [inset,height/2].map((y,i)=>'<rect class="lcd-shutter lcd-shutter-' + (i ? 'bottom' : 'top') +
      '" x="' + inset + '" y="' + y + '" width="' + (width-2*inset) +
      '" height="' + (height/2-inset) + '" fill="#080808" opacity="1" style="transform:scaleY(0)"/>').join('') +
    '<rect class="lcd-power-line" x="' + inset + '" y="' + (height/2-1) + '" width="' + (width-2*inset) +
    '" height="2" fill="#A3FF12" opacity="0"/></g>';
}
