import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchCalendar, levels, parseCalendar, publicToken } from '../scripts/lib/contribution-calendar.mjs';
import { generate } from '../scripts/generate-contributions.mjs';

const period = { start: '2026-01-02', end: '2026-01-05' };
const days = [
  { date: '2026-01-02', weekday: 5, contributionCount: 0, contributionLevel: levels[0] },
  { date: '2026-01-03', weekday: 6, contributionCount: 1, contributionLevel: levels[1] },
  { date: '2026-01-04', weekday: 0, contributionCount: 2, contributionLevel: levels[2] },
  { date: '2026-01-05', weekday: 1, contributionCount: 4, contributionLevel: levels[4] },
];
const collection = (entries = days, total = 7) => ({
  restrictedContributionsCount: 0, hasAnyRestrictedContributions: false,
  contributionCalendar: { totalContributions: total,
    weeks: [{ contributionDays: entries.slice(0, 2) }, { contributionDays: entries.slice(2) }] },
});

test('calendar keeps real dates, levels and partial weeks in Sunday-start columns', () => {
  const calendar = parseCalendar([collection()], period);
  assert.equal(calendar.columns, 2);
  assert.deepEqual(calendar.days.map(d => [d.date,d.x,d.y,d.level]), [
    ['2026-01-02',0,5,0],['2026-01-03',0,6,1],['2026-01-04',1,0,2],['2026-01-05',1,1,4],
  ]);
});

test('zero-activity days are valid; missing, duplicate and invalid days are rejected', () => {
  const zero = days.map(d => ({ ...d, contributionCount: 0, contributionLevel: levels[0] }));
  assert(parseCalendar([collection(zero,0)],period).days.every(d => d.count === 0));
  assert.throws(() => parseCalendar([collection(days.slice(1))],period), /Incomplete/);
  assert.throws(() => parseCalendar([collection([...days,days[0]])],period), /Inconsistent/);
  assert.throws(() => parseCalendar([collection([{...days[0],date:'2026-02-30'},...days.slice(1)])],period), /Invalid contribution date/);
  assert.throws(() => parseCalendar([collection(days,0)],period), /total does not match/);
});

test('restricts credentials and rejects restricted aggregate counts', async () => {
  assert.equal(await publicToken({ PROFILE_STATS_TOKEN:'fixture' }), undefined);
  assert.equal(await publicToken({ PROFILE_STATS_TOKEN:'fixture', CONTRIBUTIONS_PUBLIC_ONLY:'1' }), 'fixture');
  const env = { GITHUB_ACTIONS:'true', GITHUB_REPOSITORY:'fdhil17/fdhil17', GITHUB_TOKEN:'fixture-actions' };
  assert.equal(await publicToken(env, async () => ({data:{private:false,visibility:'public'}})), 'fixture-actions');
  assert.equal(await publicToken(env, async () => ({data:{private:true,visibility:'private'}})), undefined);
  assert.throws(() => parseCalendar([{...collection(),restrictedContributionsCount:1}],period), /visibility/);
  assert.throws(() => parseCalendar([{...collection(),hasAnyRestrictedContributions:true}],period), /visibility/);
});

test('GraphQL fixture parses the full response and rejects errors', async () => {
  const now = new Date('2026-01-05T10:00:00Z');
  const calendar = await fetchCalendar({ token:'fixture',now,fetcher:async (url, options) => {
    assert.equal(url,'https://api.github.com/graphql');
    assert.equal(options.headers.authorization,'Bearer fixture');
    const { variables, query } = JSON.parse(options.body);
    assert.match(query,/user\(login: "fdhil17"\)/);
    const entries = [];
    for(let t=Date.parse(variables.from);t<=Date.parse(variables.to);t+=86_400_000){
      const date=new Date(t);
      entries.push({date:date.toISOString().slice(0,10),weekday:date.getUTCDay(),contributionCount:0,contributionLevel:levels[0]});
    }
    return Response.json({ data: { user: { contributionsCollection: collection(entries,0) } } });
  } });
  assert.equal(calendar.days.length,365);
  await assert.rejects(fetchCalendar({ token:'fixture',now,fetcher:async () => Response.json({errors:[{message:'fixture failure'}]}) }),/GraphQL calendar query failed/);
});

test('missing auth creates an honest placeholder; API failure preserves the previous calendar', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'contribution-calendar-test-'));
  t.after(() => rm(dir, { recursive:true, force:true }));
  const output = join(dir, 'pacman.svg');
  assert.match(await generate({output,env:{},getCalendar:async () => assert.fail('Unexpected API call')}),/Placeholder/);
  const placeholder = await readFile(output,'utf8');
  assert.match(placeholder,/AWAITING GITHUB CONTRIBUTION DATA/);
  assert.doesNotMatch(placeholder,/data-date=/);
  const existing = placeholder.replace('data-calendar="awaiting"','data-calendar="public"');
  await writeFile(output,existing);
  await assert.rejects(generate({output,env:{},getToken:async () => 'fixture',
    getCalendar:async () => { throw new Error('timeout'); }}),/timeout/);
  assert.match(await generate({output,env:{}}),/preserved/);
  assert.equal(await readFile(output,'utf8'),existing);
});
