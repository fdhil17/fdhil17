export function seedOf(name) {
  return [...name].reduce((value, char) => Math.imul(value ^ char.codePointAt(0), 16777619) >>> 0, 2166136261);
}

export function particles({ name, width, height, count, transparent }) {
  let seed = seedOf(name);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const points = Array.from({length:count}, (_, index) => {
    const edge = index % 4;
    const margin = transparent ? 2 : 13;
    const depth = transparent ? 2 : Math.min(9, height * .11);
    const along = .10 + random() * .80;
    const cross = margin + random() * depth;
    const x = edge === 0 ? cross : edge === 1 ? width - cross : width * along;
    const y = edge === 2 ? cross : edge === 3 ? height - cross : height * along;
    const distance = (1 + random() * (transparent ? 2 : 7)).toFixed(2);
    const size = (transparent ? 1 : 1.3) + random() * 1.2;
    const color = ['#A3FF12', '#E4E4E7', '#8A8A8A'][index % 3];
    return '<rect data-particle="' + index + '" class="lcd-particle" x="' + x.toFixed(2) +
      '" y="' + y.toFixed(2) + '" width="' + size.toFixed(2) + '" height="' + size.toFixed(2) +
      '" fill="' + color + '" opacity="0"' + (transparent ? ' stroke="#37421f" stroke-width=".55"' : '') +
      ' style="--dx:' + (edge < 2 ? '0' : distance) + 'px;--dy:' + (edge < 2 ? '-' + distance : '0') +
      'px;--drift:' + (4 + random() * 9).toFixed(2) + 's;--phase:-' + (random() * 10).toFixed(2) + 's"/>';
  });
  return '<g aria-hidden="true" pointer-events="none">' + points.join('') + '</g>';
}

export const particleStyles = `
.lcd-particle { animation:lcd-drift var(--drift) ease-in-out var(--phase) infinite; }
@keyframes lcd-drift {
  0%,100% { transform:translate(0,0); opacity:.16; }
  50% { transform:translate(var(--dx),var(--dy)); opacity:.67; }
}
@media (prefers-reduced-motion: reduce) { .lcd-particle { animation:none; } }`;
