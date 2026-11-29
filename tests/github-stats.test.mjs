import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collect, aggregateLanguages, measurementPeriod, totalContributions, apiRequest, parseColors } from '../scripts/lib/github-api.mjs';
import { escapeXml, renderLanguages } from '../scripts/lib/svg-renderer.mjs';
import { generate } from '../scripts/generate-stats.mjs';

const hero = await readFile(new URL('../assets/hero.svg', import.meta.url), 'utf8');
const now = new Date('2024-02-29T17:00:00Z');
const json = (data, headers) => Response.json(data, { headers });

test('UTC period handles leap dates and GraphQL splits a leap-spanning window', async () => {
  const period = measurementPeriod(now);
  assert.equal(period.start, '2023-03-01');
  assert.equal(period.end, '2024-02-29');
  const queries = [];
  const total = await totalContributions('fdhil17', period, {
    token: 'fixture-token',
    fetcher: async (_, options) => {
      assert.equal(options.headers.authorization, 'Bearer fixture-token');
      queries.push(JSON.parse(options.body).variables);
      return json({ data: { user: { contributionsCollection: { restrictedContributionsCount: 0, hasAnyRestrictedContributions: false, contributionCalendar: { totalContributions: 4 } } } } });
    },
  });
  assert.equal(total, 8);
  assert.equal(queries[0].from, period.from);
  assert.equal(Date.parse(queries[1].from) - Date.parse(queries[0].to), 1);
  assert.equal(queries[1].to, period.to);
  await assert.rejects(totalContributions('fdhil17', period, {
    token: 'fixture-token',
    fetcher: async () => json({ data: { user: { contributionsCollection: {
      restrictedContributionsCount: 0, hasAnyRestrictedContributions: true,
      contributionCalendar: { totalContributions: 4 },
    } } } }),
  }), /visibility/);
});

test('public REST pagination, repository filters, public search, and empty repositories', async () => {
  const repo = (id, name, fork, stars, owner = 'fdhil17', hidden = false) =>
    ({ id, name, fork, stargazers_count: stars, private: hidden, owner: { login: owner } });
  const accesses = [];
  const result = await collect('fdhil17', { now, token: 'rest-fixture', fetcher: async (url, options) => {
    const u = new URL(url);
    accesses.push(u.pathname + u.search);
    assert.equal(options.headers.authorization, 'Bearer rest-fixture');
    if (u.pathname === '/users/fdhil17') return json({ public_repos: 4, followers: 7 });
    if (u.pathname === '/users/fdhil17/repos' && !u.searchParams.has('page')) {
      return json([repo(1, 'fdhil17', false, 3), repo(2, 'fork', true, 90)],
        { link: '<https://api.github.com/users/fdhil17/repos?page=2>; rel="next"' });
    }
    if (u.pathname === '/users/fdhil17/repos') {
      return json([repo(3, 'project', false, 2), repo(4, 'empty', false, 0),
        repo(5, 'private', false, 20, 'fdhil17', true), repo(6, 'third-party', false, 99, 'other')]);
    }
    if (u.pathname.endsWith('/languages')) return json({});
    if (u.pathname === '/search/issues') {
      const query = u.searchParams.get('q');
      assert.match(query, /author:fdhil17 is:public is:(pr|issue) created:2023-03-01\.\.2024-02-29/);
      return json({ incomplete_results: false, total_count: query.includes('is:pr') ? 5 : 2 });
    }
    assert.fail('Unexpected endpoint: ' + u.pathname);
  } });
  assert.equal(result.stats.contributions, null);
  assert.equal(result.stats.stars, 5);
  assert.equal(result.stats.pullRequests, 5);
  assert.equal(result.stats.issues, 2);
  assert.deepEqual(result.languages, { total: 0, rows: [], repositoryCount: 2 });
  assert.deepEqual(accesses.filter(x => x.endsWith('/languages')),
    ['/repos/fdhil17/project/languages', '/repos/fdhil17/empty/languages']);
});

test('language bytes aggregate, sort, and put ranks below six into Other', () => {
  const languages = aggregateLanguages([{ PHP: 50, CSS: 10, HTML: 10, Lua: 5, Go: 5, Rust: 5, Ruby: 5 }, { PHP: 10 }]);
  assert.equal(languages.total, 100);
  assert.deepEqual(languages.rows.map(x => [x.name, x.bytes, x.percent]),
    [['PHP', 60, 60], ['CSS', 10, 10], ['HTML', 10, 10], ['Go', 5, 5], ['Lua', 5, 5], ['Ruby', 5, 5], ['Other', 5, 5]]);
  assert.throws(() => aggregateLanguages([{ CSS: -1 }]), /Invalid language bytes/);
  assert.throws(() => parseColors('<html>not YAML</html>'), /Invalid GitHub Linguist/);
});

test('authentication, rate limit, network, and GraphQL errors never return zero', async () => {
  const endpoint = 'https://api.github.com/users/fdhil17';
  for (const status of [401, 403, 429, 503]) {
    await assert.rejects(apiRequest(endpoint, { fetcher: async () => new Response('', { status }) }), new RegExp('HTTP ' + status));
  }
  await assert.rejects(apiRequest(endpoint, { fetcher: async () => { throw new Error('timeout'); } }), /timeout/);
  await assert.rejects(totalContributions('fdhil17', measurementPeriod(now), {
    token: 'fixture', fetcher: async () => json({ errors: [{ message: 'private server details' }] }),
  }), /GitHub GraphQL contribution query failed/);
});

test('SVG escapes language names and reports empty byte data', () => {
  assert.equal(escapeXml('<x> "a" & \'b\''), '&lt;x&gt; &quot;a&quot; &amp; &apos;b&apos;');
  const svg = renderLanguages({ repositoryCount: 1, rows: [{ name: 'Test & <Lang>', percent: 100, color: '#123456' }] }, hero);
  assert.match(svg, /Test &amp; &lt;Lang&gt;/);
  assert.match(svg, /100\.00%/);
  assert.match(renderLanguages({ repositoryCount: 1, rows: [] }, hero), /NO LANGUAGE BYTES REPORTED/);
});

test('failed collection preserves both cards; stable data avoids timestamp-only changes', async t => {
  const root = await mkdtemp(join(tmpdir(), 'profile-stats-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'assets/stats'), { recursive: true });
  await writeFile(join(root, 'assets/hero.svg'), hero);
  const path = join(root, 'assets/stats/stats.svg');
  const languagePath = join(root, 'assets/stats/languages.svg');
  const snapshot = {
    stats: { login: 'fdhil17', period: measurementPeriod(now), contributions: 10,
      publicRepos: 1, stars: 0, pullRequests: 2, issues: 0, followers: 4 },
    languages: { total: 0, rows: [], repositoryCount: 1 },
  };
  const run = data => generate({ root, fetchData: async () => data, env: {}, report() {} });
  await generate({ root, env:{ PROFILE_STATS_TOKEN:'fixture' }, report() {}, fetchData: async (_, options) => {
    assert.equal(options.profileToken, undefined);
    return snapshot;
  } });
  const stats = await readFile(path, 'utf8');
  const langs = await readFile(languagePath, 'utf8');
  await assert.rejects(generate({ root, fetchData: async () => { throw new Error('failed request'); } }), /failed request/);
  assert.equal(await readFile(languagePath, 'utf8'), langs);
  assert.equal(await readFile(path, 'utf8'), stats);
  await run({ ...snapshot, stats: { ...snapshot.stats, period: measurementPeriod('2024-03-01T17:00Z') } });
  assert.equal(await readFile(path, 'utf8'), stats);
  await run({ ...snapshot, stats: { ...snapshot.stats, contributions: null } });
  assert.equal(await readFile(path, 'utf8'), stats);
});
