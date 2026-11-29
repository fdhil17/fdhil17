import { createHash } from 'node:crypto';
import { withCrt } from './crt-effects.mjs';
import { animateTypography } from './text-animation.mjs';

export const escapeXml = value => String(value).replace(/[<>&"']/g, char =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]);

export const statsKey = ({ period, ...metrics }) =>
  createHash('sha256').update(JSON.stringify(metrics)).digest('hex');

function bitmap(title, hero) {
  return [...title].map((char, index) => {
    if (char === ' ') return '';
    const code = char.charCodeAt(0);
    const terminal = hero.match(new RegExp('<path id="terminal-' + code + '" d="([^"]+)"'))?.[1];
    const primary = hero.match(new RegExp('<path id="glyph-' + code + '" d="([^"]+)"'))?.[1];
    const numerals = { '0':'0e11131519110e', '1':'040c040404040e', '2':'0e11010204081f', '3':'1f01010e01011f',
      '4':'1212121f020202', '5':'1f10101e01011e', '6':'0e10101e11110e', '7':'1f010204080808',
      '8':'0e11110e11110e', '9':'0e11110f01010e', ',':'00000000000604' };
    const digit = numerals[char]?.match(/../g).flatMap((row,y) =>
      Array.from({length:5},(_,x) => parseInt(row,16) & (16 >> x) ? 'M' + x*2.4 + ' ' + y*2.4 + 'h2.4v2.4h-2.4z' : '')
    ).join(' ');
    const g = 'M2.4 0h9.6v3H2.4z M0 3h2.4v15H0z M7.2 9h4.8v3H7.2z M9.6 12h2.4v6H9.6z M2.4 18h9.6v3H2.4z';
    const shape = digit ?? terminal ?? primary ?? (char === 'G' ? g : null);
    if (!shape) throw new Error('Missing bitmap glyph: ' + char);
    const scale = !digit && !terminal && primary ? ' scale(.4 .5)' : '';
    return '    <path d="' + shape + '" transform="translate(' + index * (/^[0-9,]+$/.test(title) ? 13 : 15) + ' 0)' + scale + '"/>';
  }).filter(Boolean).join('\n');
}

function card(title, description, body, hero, metadata = '') {
  const name = title === 'PLAYER STATISTICS' ? 'stats' : 'languages';
  return animateTypography(withCrt([
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 340" width="480" height="340" role="img" aria-labelledby="title description"' + metadata + '>',
    '  <title id="title">' + escapeXml(title) + '</title>',
    '  <desc id="description">' + escapeXml(description) + '</desc>',
    '  <style>',
    '    .metric-row { animation:row-in .52s ease-out var(--delay) backwards; }',
    '    .metric-value { animation:value-in .55s steps(5,end) calc(var(--delay) + .3s) backwards; }',
    '    .bar-pixel { animation:row-in .22s ease-out var(--delay) backwards; }',
    '    .row-indicator { animation:indicator 9s ease-in-out var(--delay) infinite; }',
    '    @keyframes row-in { from { opacity:0; } to { opacity:1; } }',
    '    @keyframes value-in { from { clip-path:inset(0 0 0 100%); opacity:0; } to { clip-path:inset(0); opacity:1; } }',
    '    @keyframes indicator { 0%,70%,100% { opacity:.35; } 77% { opacity:.88; } }',
    '    @media (prefers-reduced-motion: reduce) { .metric-row,.metric-value,.bar-pixel,.row-indicator { animation:none; } }',
    '  </style>',
    '  <defs>',
    '    <pattern id="scanlines" width="1" height="5" patternUnits="userSpaceOnUse">',
    '      <rect width="1" height="1" fill="#E4E4E7" opacity=".055"/>',
    '    </pattern>',
    '  </defs>',
    '  <rect width="480" height="340" fill="#080808"/>',
    '  <g fill="none" stroke="#2A2A2A">',
    '    <rect x="3.5" y="3.5" width="473" height="333"/>',
    '    <rect x="9.5" y="8.5" width="461" height="323"/>',
    '    <path d="M25 59.5H455 M25 284.5H455"/>',
    '  </g>',
    '  <rect x="10" y="9" width="460" height="322" fill="url(#scanlines)"/>',
    '  <path d="M4 15V4h12 M464 4h12v11 M4 325v11h12 M464 336h12v-11" fill="none" stroke="#A3FF12" stroke-width="1.5"/>',
    '  <g transform="translate(26 24)" fill="#E4E4E7" aria-hidden="true">',
    '    <text x="0" y="21" font-size="24">' + escapeXml(title) + '</text>',
    '  </g>',
    '  <g fill="#E4E4E7" font-family="ui-monospace, Consolas, monospace">',
    ...body,
    '  </g>',
    '</svg>',
    '',
  ].join('\n'), { width:480, height:340, name, count:12, fullSignal:true, cycle:name === 'stats' ? 19 : 23 }), { name, numeric:true });
}

const format = new Intl.NumberFormat('en-US');
function text(x, y, value, { size = 20, fill = '#E4E4E7', end = false } = {}) {
  return '    <text x="' + x + '" y="' + y + '" fill="' + fill + '" font-size="' + size + '"' +
    (end ? ' text-anchor="end"' : '') + '>' + escapeXml(value) + '</text>';
}

export function renderStats(data, hero, period = data?.period) {
  const title = 'PLAYER STATISTICS';
  if (!data) return card(title, 'Awaiting GitHub data.', [text(26, 108, 'AWAITING GITHUB DATA')], hero);
  const rows = [
    ['Total Contributions', data.contributions], ['Public Repositories', data.publicRepos],
    ['Stars Earned', data.stars], ['Pull Requests', data.pullRequests],
    ['Issues Created', data.issues], ['Followers', data.followers],
  ];
  const content = rows.map(([label, value], i) => {
    const y = 93 + i * 32;
    const formatted = value === null ? 'N/A' : format.format(value);
    return '<g class="metric-row" style="--delay:' + (i*.15).toFixed(2) + 's">' +
      '<rect class="row-indicator" x="18" y="' + (y-9) + '" width="4" height="4" fill="#A3FF12" opacity=".35"/>' +
      text(29,y,label) + '<g class="metric-value" fill="#A3FF12" aria-label="' + escapeXml(formatted) + '">' +
      (value === null ? text(454,y,formatted,{fill:'#8A8A8A',end:true}) :
        '<g transform="translate(' + (454-(formatted.length*13)) + ' ' + (y-16) + ')">' +
        bitmap(formatted, hero) + '</g>') + '</g></g>';
  });
  content.push(
    text(26, 300, 'Activity UTC: ' + period.start + ' to ' + period.end, { size: 13, fill: '#8A8A8A' }),
    text(26, 314, data.contributions === null ? 'Public PRs/issues; total needs GraphQL auth.' :
      'Public PRs/issues and contribution calendar.', { size: 13, fill: '#8A8A8A' }),
    text(26, 328, 'Current public data; stars exclude forks.', { size: 13, fill: '#8A8A8A' }),
  );
  const description = rows.map(([label, n]) => label + ': ' + (n ?? 'unavailable')).join('. ') +
    '. Activity period UTC: ' + period.start + ' to ' + period.end +
    '. Pull requests and issues are public; contribution totals require a public-only credential. Stars are from owned public non-forks.';
  return card(title, description, content, hero,
    ' data-key="' + statsKey(data) + '" data-from="' + period.start + '" data-to="' + period.end +
    '" data-contributions="' + (data.contributions === null ? 'unavailable' : 'available') + '"' +
    (data.contributions === null ? '' : ' data-contributions-scope="public"'));
}

export function renderLanguages(data, hero) {
  const title = 'LANGUAGE ANALYSIS';
  if (!data) return card(title, 'Awaiting GitHub data.', [text(26, 108, 'AWAITING GITHUB DATA')], hero);
  const content = [];
  for (const [index, row] of data.rows.entries()) {
    const y = 86 + 28 * index;
    const color = /^#[\da-f]{6}$/i.test(row.color) ? row.color : '#8A8A8A';
    const value = row.percent.toFixed(2) + '%';
    const name = [...row.name].length > 22 ? [...row.name].slice(0, 21).join('') + '…' : row.name;
    content.push('<g class="metric-row" style="--delay:' + (index*.14).toFixed(2) + 's">', text(26, y, name, { size: 17 }));
    // Each segment represents 5%; the last filled segment can be partial.
    for (let segment = 0; segment < 20; segment++) {
      const x = 260 + segment * 6;
      const width = Math.min(1, Math.max(0, row.percent / 5 - segment)) * 4;
      content.push('    <rect x="' + x + '" y="' + (y - 12) + '" width="4" height="12" fill="#2A2A2A"/>');
      if (width > 0) content.push('    <rect class="bar-pixel" style="--delay:' + (index*.14+.2+segment*.035).toFixed(3) + 's" x="' + x + '" y="' + (y - 12) + '" width="' + width.toFixed(3) + '" height="12" fill="' + color + '"/>');
    }
    content.push('<g class="metric-value">' + text(454, y, value, { size:17, end:true }) + '</g></g>');
  }
  if (!data.rows.length) content.push(text(26, 108, 'NO LANGUAGE BYTES REPORTED', { size: 18 }));
  content.push(
    text(26, 304, 'Language bytes in owned public repositories.', { size: 13, fill: '#8A8A8A' }),
    text(26, 321, 'Excludes forks and the profile repository.', { size: 13, fill: '#8A8A8A' }),
  );
  return card(title, 'Language bytes across ' + data.repositoryCount +
    ' eligible public owned repositories, excluding forks and the profile repository. ' +
    data.rows.map(row => row.name + ': ' + row.percent.toFixed(2) + '%').join('. '), content, hero);
}
