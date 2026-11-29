import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchCalendar, publicToken } from './lib/contribution-calendar.mjs';
import { simulate } from './lib/pacman-simulation.mjs';
import { renderArena } from './lib/pacman-renderer.mjs';

export async function generate({
  env = process.env, getToken = publicToken, getCalendar = fetchCalendar,
  output = fileURLToPath(new URL('../assets/contributions/pacman.svg', import.meta.url)),
} = {}) {
  let previous;
  try { previous = await readFile(output, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  let calendar;
  let failure;
  try {
    const token = await getToken(env);
    if (token) calendar = await getCalendar({ token });
  } catch (error) {
    failure = error;
  }
  if (!calendar && previous) {
    if (failure) throw failure;
    return 'Existing SVG preserved; public calendar credential unavailable.';
  }
  const svg = calendar ? renderArena(calendar, simulate(calendar.days)) : renderArena();
  if (svg === previous) return 'Contribution SVG unchanged.';
  const temp = output + '.' + process.pid + '.tmp';
  try {
    await writeFile(temp, svg, { encoding: 'utf8', flag: 'wx' });
    await rename(temp, output);
  } finally {
    await rm(temp, { force: true });
  }
  if (failure) throw failure;
  if (!calendar) return 'Placeholder created; public calendar credential unavailable.';
  return 'Public-visible calendar: ' + calendar.start + ' to ' + calendar.end + ' (' + calendar.days.length + ' days).';
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  generate().then(console.log).catch(error => {
    console.error('Contribution update failed: ' + error.message);
    process.exitCode = 1;
  });
}
