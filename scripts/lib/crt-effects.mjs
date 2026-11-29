import { lcdLayers } from './lcd-effects.mjs';

// The native image is always present. Short-lived, clipped copies carry the signal distortion.
export function withCrt(svg, { width, height, cycle = 19, delay = 0, name = 'arcade', count = 8, transparent = false, fullSignal = false }) {
  const split = svg.indexOf('</defs>') + '</defs>'.length;
  if (split < '</defs>'.length || !svg.trimEnd().endsWith('</svg>')) {
    throw new Error('CRT effects require a standalone SVG with defs');
  }
  const band = Math.max(2, Math.round(height * .026));
  const inset = transparent ? 0 : width > 300 ? 11 : 6;
  const y = [Math.round(height * .31), Math.round(height * .59), Math.round(height * .76)];
  const gate = '0%,75%,76.7%,100% { opacity:0 } 75.1%,76.55% { opacity:1 }';
  const styles = `<style>
    .signal-sweep { animation: signal-sweep ${cycle * .72}s linear ${delay}s infinite; }
    .signal-slice { animation: signal-gate ${cycle}s step-end ${delay}s infinite; }
    .signal-copy { animation: signal-shift ${cycle}s step-end ${delay}s infinite; }
    @keyframes signal-gate { ${gate} }
    @keyframes signal-shift {
      0%,75%,76.7%,100% { transform:translate(0,0); }
      75.1% { transform:translate(7px,-1px); }
      75.7% { transform:translate(-5px,1px); }
      76.1% { transform:translate(3px,0); }
    }
    @keyframes signal-sweep {
      0%,50% { transform:translateY(0); opacity:0; }
      56%,83% { opacity:.52; }
      94%,100% { transform:translateY(${height + 24}px); opacity:0; }
    }
    @media (prefers-reduced-motion: reduce) {
      * { animation:none!important; }
      .signal-slice, .signal-sweep { display:none; }
    }
  </style>`;
  const clips = '<defs><linearGradient id="fdhil-crt-sweep" x2="0" y2="1">' +
    '<stop stop-color="#A3FF12" stop-opacity="0"/><stop offset=".52" stop-color="#A3FF12" stop-opacity=".045"/>' +
    '<stop offset="1" stop-color="#A3FF12" stop-opacity="0"/></linearGradient>' +
    '<clipPath id="fdhil-crt-screen"><rect x="' + inset + '" y="' + inset + '" width="' + (width - 2 * inset) +
    '" height="' + (height - 2 * inset) + '"/></clipPath><clipPath id="fdhil-crt-bands">' + y.map(top =>
    '<rect x="' + inset + '" y="' + top + '" width="' + (width - inset * 2) + '" height="' + band + '"/>'
  ).join('') + '</clipPath></defs>';
  const pixels = Array.from({ length: 9 }, (_, i) => {
    const x = inset + Math.round((width - 2 * inset) * ((i * 17 + 9) % 97) / 97);
    return '<rect x="' + x + '" y="' + (y[i % 3] + (i % 2)) + '" width="' + (2 + i % 5) +
      '" height="1" fill="' + (i % 2 ? '#A3FF12' : '#E4E4E7') + '" opacity=".64"/>';
  }).join('');
  const end = svg.lastIndexOf('</svg>');
  return svg.slice(0, split) + '\n  ' + styles + '\n  ' + clips +
    '\n  <g id="fdhil-crt-image">' + svg.slice(split, end) + '  </g>\n' +
    '  <g clip-path="url(#fdhil-crt-screen)" aria-hidden="true"><rect class="signal-sweep" x="' + inset +
    '" y="-24" width="' + (width - 2 * inset) + '" height="24" opacity="0" fill="url(#fdhil-crt-sweep)"/></g>\n' +
    '  <g class="signal-slice" clip-path="url(#fdhil-crt-bands)" opacity="0" aria-hidden="true" pointer-events="none">\n' +
    '    <use href="#fdhil-crt-image" x="-3" opacity=".46"/>\n' +
    '    <use class="signal-copy" href="#fdhil-crt-image"/>\n' +
    '    <g fill="#A3FF12" opacity=".16">' + y.map(top => '<rect x="' + inset + '" y="' + top +
      '" width="' + (width - inset * 2) + '" height="1"/>').join('') + '</g>\n' +
    '    ' + pixels + '\n  </g>\n' + lcdLayers({name,width,height,inset,count,transparent,fullSignal}) + svg.slice(end);
}
