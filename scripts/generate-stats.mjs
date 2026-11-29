import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collect } from './lib/github-api.mjs';
import { renderLanguages, renderStats, statsKey } from './lib/svg-renderer.mjs';

async function readOptional(file) {
  try { return await readFile(file, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

export async function generate({ root, fetchData = collect, env = process.env, report = console.log }) {
  const hero = await readFile(join(root, 'assets/hero.svg'), 'utf8');
  const output = join(root, 'assets/stats');
  const statsPath = join(output, 'stats.svg');
  const languagesPath = join(output, 'languages.svg');
  const previous = await readOptional(statsPath);
  const oldLanguages = await readOptional(languagesPath);
  const placeholder = env.STATS_PLACEHOLDER === '1';
  const result = placeholder ? null : await fetchData('fdhil17', {
    token: env.GITHUB_TOKEN || undefined,
    profileToken: env.CONTRIBUTIONS_PUBLIC_ONLY === '1' ? env.PROFILE_STATS_TOKEN || undefined : undefined,
  });
  const keepStats = previous && (placeholder || (result.stats.contributions === null && previous.includes('data-contributions-scope="public"')));
  const savedPeriod = previous?.match(/data-key="([a-f\d]{64})" data-from="(\d{4}-\d{2}-\d{2})" data-to="(\d{4}-\d{2}-\d{2})"/);
  const period = result && savedPeriod?.[1] === statsKey(result.stats) ?
    { start: savedPeriod[2], end: savedPeriod[3] } : result?.stats.period;
  const outputs = [
    [statsPath, previous, keepStats ? previous : renderStats(result?.stats, hero, period)],
    [languagesPath, oldLanguages, placeholder && oldLanguages ? oldLanguages : renderLanguages(result?.languages, hero)],
  ];
  const staged = outputs.filter(([, before, after]) => before !== after)
    .map(([file, , svg]) => ({ file, temp: file + '.' + process.pid + '.tmp', svg }));
  try {
    for (const entry of staged) await writeFile(entry.temp, entry.svg, { encoding: 'utf8', flag: 'wx' });
    for (const entry of staged) await rename(entry.temp, entry.file);
  } finally {
    for (const entry of staged) await rm(entry.temp, { force: true });
  }
  if (result) {
    report(JSON.stringify({ ...result, preservedPreviousStats: Boolean(keepStats) }, null, 2));
  } else {
    report('No API calls made; missing output initialized with placeholders.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generate({ root: fileURLToPath(new URL('..', import.meta.url)) })
    .catch(error => { console.error('Statistics were not updated: ' + error.message); process.exitCode = 1; });
}

