export const duration = 44;
const moves = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const key = (x, y) => x + ':' + y;

function shortest(start, accepts, field, blocked = new Set()) {
  const visited = new Set([start]);
  const queue = [{ cell: start, first: start }];
  for (let i = 0; i < queue.length; i++) {
    const { cell, first } = queue[i];
    if (accepts(cell)) return first;
    const { x, y } = field.get(cell);
    for (const [dx, dy] of moves) {
      const next = key(x + dx, y + dy);
      if (!field.has(next) || visited.has(next) || blocked.has(next)) continue;
      visited.add(next);
      queue.push({ cell: next, first: cell === start ? next : first });
    }
  }
  return start;
}

export function simulate(days, limit = 72) {
  const field = new Map(days.map(day => [key(day.x, day.y), day]));
  const targets = new Set([...field].filter(([, day]) => day.count > 0).map(([cell]) => cell));
  const cells = [...field.keys()];
  if (cells.length < 4 || !targets.size) return { tracks: [], consumed: [], collision: false };
  let player = cells[0];
  let ghosts = [cells.at(-1), cells.at(-2), cells.at(-3)];
  const tracks = [player, ...ghosts].map(cell => [cell]);
  const consumed = [];
  let collision = false;
  function consume(cell, step) {
    if (targets.delete(cell)) consumed.push({ cell, step });
  }
  consume(player, 0);
  for (let step = 1; step <= limit && targets.size; step++) {
    const next = shortest(player, cell => targets.has(cell), field, new Set(ghosts));
    if (next === player) break;
    const before = field.get(player);
    const after = field.get(next);
    const ahead = key(after.x + after.x - before.x, after.y + after.y - before.y);
    const opportunistic = shortest(next, cell => targets.has(cell) && cell !== next, field);
    const goals = [next, field.has(ahead) ? ahead : next, opportunistic];
    const nextGhosts = ghosts.map((ghost, i) => (step + i) % (3 + i) === 0 ?
      shortest(ghost, cell => cell === goals[i], field) : ghost);
    if (nextGhosts.some((ghost, i) => ghost === next || (ghost === player && ghosts[i] === next))) {
      collision = true;
      break;
    }
    player = next;
    ghosts = nextGhosts;
    [player, ...ghosts].forEach((cell, i) => tracks[i].push(cell));
    consume(player, step);
  }
  // Retrace paths so every loop finishes at its starting position without a teleport.
  return { tracks: tracks.map(track => track.concat(track.slice(0, -1).reverse())), consumed, collision };
}
