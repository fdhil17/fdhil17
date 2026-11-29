import { escapeXml } from './svg-renderer.mjs';
import { duration } from './pacman-simulation.mjs';
import { withCrt } from './crt-effects.mjs';
import { animateTypography } from './text-animation.mjs';

export const palette = ['#161B13', '#263B14', '#466618', '#719C20', '#A3FF12'];
const ink = '#E4E4E7';
const green = '#A3FF12';
const dim = '#8A8A8A';
const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const timeline = duration + 's linear infinite';
const round = value => Number(value.toFixed(3));
const rect = (x, y, w, h, color, extra = '') =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + color + '"' + extra + '/>';
const text = (x, y, value, size, fill = ink, extra = '') =>
  '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '"' + extra + '>' + escapeXml(value) + '</text>';
const percent = (i, steps) => round(i / Math.max(1, steps) * 100) + '%';

function facing(before, after) {
  if (after.x > before.x) return 0;
  if (after.y > before.y) return 90;
  if (after.x < before.x) return 180;
  if (after.y < before.y) return -90;
  return null;
}

function sprite(index) {
  if (index === 0) {
    // Stepped circular silhouette with an offset visor and a direction-facing bite.
    return '<g class="facing-0"><path d="M-3 -7h6v1h2v2h2v8H5v2H3v1h-6V6h-2V4h-2v-8h2v-2h2z" fill="#A3FF12"/>' +
      '<path class="mouth" d="M0 0h1v-1h2v-1h2v-1h2v6H5V2H3V1H1v-1z" fill="#080808"/>' +
      '<path d="M0 -5h2v2H0z" fill="#080808"/><path d="M-5 -3h1v4h-1z" fill="#E4E4E7" opacity=".65"/></g>';
  }
  const color = [ink, dim, '#719C20'][index - 1];
  return '<use href="#hero-ghost" fill="' + color + '" transform="scale(.125) translate(-56 -56)"/>' +
    '<path d="M-3.7 -2.5h2.6v3.2h-2.6z M1.1 -2.5h2.6v3.2H1.1z" fill="#080808"/>' +
    '<path class="facing-' + index + '" d="M-2.9 -1.6h1v1.2h-1z M1.9 -1.6h1v1.2h-1z" fill="#E4E4E7"/>';
}

function directionTransform(index, angle) {
  if (index === 0) return 'rotate(' + angle + 'deg)';
  const radians = angle * Math.PI / 180;
  return 'translate(' + round(Math.cos(radians) * .65) + 'px,' + round(Math.sin(radians) * .65) + 'px)';
}

export function renderArena(calendar = null, game = { tracks: [], consumed: [] }) {
  const active = Boolean(calendar);
  const title = 'CONTRIBUTION ARCADE';
  const description = active ? 'GitHub contribution calendar for fdhil17, ' + calendar.start + ' to ' + calendar.end +
    ' UTC. Public-visible counts. The arcade animation temporarily dims visited cells.' :
    'Awaiting GitHub contribution data for fdhil17.';
  const styles = [];
  const nodes = [];
  if (active) {
    const stepX = Math.min(18, Math.floor(894 / calendar.columns));
    const size = Math.min(15, stepX - 2);
    const field = new Map(calendar.days.map(day => [day.x + ':' + day.y, day]));
    const locate = ({ x, y }) => [44 + x * stepX, 91 + y * 19];
    for (const day of calendar.days) {
      const [x, y] = locate(day);
      nodes.push('<g>' + rect(x, y, size, size, palette[day.level], ' data-date="' + escapeXml(day.date) +
        '" data-count="' + day.count + '"') + '<title>' + escapeXml(day.date) + ': ' + day.count + ' contributions</title></g>');
    }
    let shownMonth;
    let labelColumn = -4;
    for (const day of calendar.days) {
      const key = day.date.slice(0, 7);
      if (key !== shownMonth && day.x - labelColumn >= 3) {
        nodes.push(text(locate(day)[0], 80, month.format(new Date(day.date + 'T00:00:00Z')), 19, dim));
        shownMonth = key;
        labelColumn = day.x;
      }
    }
    const steps = Math.max(game.tracks[0]?.length - 1 || 0, 1);
    for (const [index, item] of game.consumed.entries()) {
      const [x, y] = locate(field.get(item.cell));
      const reveal = Math.max(.02, Number(percent(item.step, steps).slice(0, -1)));
      styles.push('@keyframes visit-' + index + ' { 0% { opacity:0 } ' + round(reveal) +
        '% { opacity:.78 } 85% { opacity:.78 } 100% { opacity:0 } }');
      nodes.push(rect(x, y, size, size, '#080808', ' class="motion" opacity="0" pointer-events="none" style="animation:visit-' +
        index + ' ' + duration + 's step-end infinite"'));
    }
    for (const [index, track] of game.tracks.entries()) {
      const position = [];
      const direction = [];
      let angle = 0;
      for (const [i, cell] of track.entries()) {
        const point = field.get(cell);
        const [x, y] = locate(point).map(value => value + size / 2);
        const at = percent(i, steps);
        position.push(at + ' { opacity:1; transform:translate(' + x + 'px,' + y + 'px) }');
        const nextAngle = facing(point, field.get(track[i + 1] ?? cell));
        if (nextAngle !== null) angle = nextAngle;
        direction.push(at + ' { transform:' + directionTransform(index, angle) + ' }');
      }
      if (track.length === 1) {
        position.push(position[0].replace('0%', '100%'));
        direction.push(direction[0].replace('0%', '100%'));
      }
      styles.push('.move-' + index + ' { animation: move-' + index + ' ' + timeline + ' }',
        '@keyframes move-' + index + ' { ' + position.join(' ') + ' }',
        '.facing-' + index + ' { animation: face-' + index + ' ' + duration + 's step-end infinite }',
        '@keyframes face-' + index + ' { ' + direction.join(' ') + ' }');
      nodes.push('<g class="motion move-' + index + '" opacity="0" aria-hidden="true"><g filter="url(#glow)">' +
        sprite(index) + '</g></g>');
    }
    nodes.push(text(44, 252, calendar.start + ' to ' + calendar.end + ' UTC', 18, ink),
      text(44, 273, 'Public-visible contributions', 17, dim));
    nodes.push(text(693, 253, 'Less', 17, dim),
      ...palette.map((color, index) => rect(746 + 19 * index, 240, 15, 15, color)),
      text(850, 253, 'More', 17, dim));
  } else {
    nodes.push(text(480, 151, 'AWAITING GITHUB CONTRIBUTION DATA', 25, ink, ' text-anchor="middle"'),
      text(480, 181, 'fdhil17 / PUBLIC CONTRIBUTION CALENDAR', 17, dim, ' text-anchor="middle"'));
  }
  return animateTypography(withCrt(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 285" width="960" height="285" role="img" aria-labelledby="title description" data-calendar="${active ? 'public' : 'awaiting'}">
  <title id="title">${title}</title>
  <desc id="description">${escapeXml(description)}</desc>
  <style>
    .sweep { animation: sweep 10s linear infinite; }
    .flicker { animation: flicker 13s ease-in-out infinite; }
    .mouth { animation: bite .48s ease-in-out infinite; }
    @keyframes bite { 0%,100% { transform:scaleY(1) } 50% { transform:scaleY(0) } }
    @keyframes sweep { 0%,40% { transform:translateY(0); opacity:0 } 50%,90% { opacity:.45 } 100% { transform:translateY(310px); opacity:0 } }
    @keyframes flicker { 0%,100% { opacity:.025 } 54% { opacity:.004 } }
    ${styles.join('\n    ')}
    @media (prefers-reduced-motion: reduce) {
      .motion, .motion *, .sweep, .flicker { animation:none !important; }
      .motion, .sweep, .flicker { display:none; }
    }
  </style>
  <defs>
    <!-- The FDHIL17 hero mascot silhouette, reused on the calendar grid. -->
    <path id="hero-ghost" d="M42 7h28v7h-28z M28 14h56v7h-56z M21 21h70v7h-70z M14 28h84v7h-84z M14 35h84v7h-84z M7 42h98v7h-98z M7 49h98v7h-98z M7 56h98v7h-98z M7 63h98v7h-98z M7 70h98v7h-98z M7 77h98v7h-98z M7 84h98v7h-98z M7 91h98v7h-98z M7 98h21v7h-21z M42 98h28v7h-28z M84 98h21v7h-21z M7 105h14v7h-14z M49 105h14v7h-14z M91 105h14v7h-14z"/>
    <clipPath id="screen"><rect x="10" y="10" width="940" height="265"/></clipPath>
    <pattern id="scanlines" width="1" height="5" patternUnits="userSpaceOnUse">
      <rect width="1" height="1" fill="#E4E4E7" opacity=".053"/>
    </pattern>
    <linearGradient id="scan" x2="0" y2="1">
      <stop stop-color="#A3FF12" stop-opacity="0"/>
      <stop offset=".5" stop-color="#A3FF12" stop-opacity=".13"/>
      <stop offset="1" stop-color="#A3FF12" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="vignette" r=".73">
      <stop offset=".55" stop-color="#080808" stop-opacity="0"/>
      <stop offset="1" stop-color="#080808" stop-opacity=".32"/>
    </radialGradient>
    <filter id="glow" x="-.5" y="-.5" width="2" height="2">
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="blur"/>
      <feComponentTransfer in="blur"><feFuncA type="linear" slope=".32"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="960" height="285" fill="#080808"/>
  <g fill="none" stroke="#2A2A2A">
    <rect x="3.5" y="3.5" width="953" height="278"/>
    <rect x="9.5" y="9.5" width="941" height="266"/>
    <path d="M44 55.5h872 M44 228.5h872"/>
  </g>
  <g clip-path="url(#screen)" aria-hidden="true">
    <rect x="10" y="10" width="940" height="265" fill="url(#vignette)"/>
    <rect x="10" y="10" width="940" height="265" fill="url(#scanlines)"/>
    <rect class="sweep" x="10" y="-38" width="940" height="38" fill="url(#scan)" opacity="0"/>
    <rect class="flicker" x="10" y="10" width="940" height="265" fill="#E4E4E7" opacity="0"/>
  </g>
  <path d="M4 15V4h15 M941 4h15v11 M4 270v11h15 M941 281h15v-11"
        fill="none" stroke="#A3FF12" stroke-width="1.5"/>
  <g font-family="ui-monospace, Consolas, monospace">
    ${text(44,41,title,25,ink,' font-weight="bold" letter-spacing="1"')}
    ${text(916,41,'PLAYER 1',20,green,' text-anchor="end"')}
    ${nodes.join('\n    ')}
  </g>
</svg>
`, { width:960, height:285, name:'contribution', count:20, fullSignal:true, cycle:31, delay:-5 }), { name:'contribution', numeric:true });
}
