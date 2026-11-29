import { apiRequest, integer, measurementPeriod, requireUnrestrictedCollection } from './github-api.mjs';

const DAY = 86_400_000;
export const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

function utcDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('Invalid contribution date');
  const timestamp = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid contribution date');
  }
  return timestamp;
}

export function parseCalendar(collections, period) {
  const start = utcDay(period.start);
  const end = utcDay(period.end);
  const origin = start - new Date(start).getUTCDay() * DAY;
  const columns = Math.floor((end - origin) / (7 * DAY)) + 1;
  const days = new Map();
  for (const collection of collections) {
    requireUnrestrictedCollection(collection);
    const calendar = collection.contributionCalendar;
    if (!Array.isArray(calendar?.weeks)) throw new Error('Invalid contribution calendar');
    let sum = 0;
    for (const week of calendar.weeks) {
      if (!Array.isArray(week.contributionDays)) throw new Error('Invalid contribution week');
      for (const day of week.contributionDays) {
        const timestamp = utcDay(day.date);
        const y = new Date(timestamp).getUTCDay();
        const x = Math.floor((timestamp - origin) / (7 * DAY));
        const count = integer(day.contributionCount, 'contribution count');
        const level = levels.indexOf(day.contributionLevel);
        if (timestamp < start || timestamp > end) continue; // Exclude days outside the requested window.
        if (day.weekday !== y || level < 0 || (count === 0) !== (level === 0) || days.has(day.date)) {
          throw new Error('Inconsistent contribution day');
        }
        days.set(day.date, { date: day.date, x, y, count, level });
        sum += count;
      }
    }
    if (integer(calendar.totalContributions, 'calendar total') !== sum) {
      throw new Error('Contribution calendar total does not match its days');
    }
  }
  if (days.size !== (end - start) / DAY + 1) throw new Error('Incomplete contribution calendar');
  return { start: period.start, end: period.end, columns, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}

export async function fetchCalendar({ token, now = new Date(), fetcher = fetch }) {
  const period = measurementPeriod(now);
  const start = Date.parse(period.from);
  const end = Date.parse(period.to);
  const collections = [];
  const query = `query Calendar($from: DateTime!, $to: DateTime!) {
    user(login: "fdhil17") {
      contributionsCollection(from: $from, to: $to) {
        restrictedContributionsCount hasAnyRestrictedContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date weekday contributionCount contributionLevel color } }
        }
      }
    }
  }`;
  for (let from = start; from <= end; from += 365 * DAY) {
    const to = Math.min(end, from + 365 * DAY - 1);
    const { data } = await apiRequest('https://api.github.com/graphql', {
      token, fetcher, method: 'POST',
      body: { query, variables: { from: new Date(from).toISOString(), to: new Date(to).toISOString() } },
    });
    if (data.errors?.length || !data.data?.user) throw new Error('GitHub GraphQL calendar query failed');
    collections.push(data.data.user.contributionsCollection);
  }
  return parseCalendar(collections, period);
}

export async function publicToken(env, request = apiRequest) {
  if (env.CONTRIBUTIONS_PUBLIC_ONLY === '1' && env.PROFILE_STATS_TOKEN) return env.PROFILE_STATS_TOKEN;
  if (env.GITHUB_ACTIONS === 'true' && env.GITHUB_REPOSITORY === 'fdhil17/fdhil17' && env.GITHUB_TOKEN) {
    const { data } = await request('https://api.github.com/repos/fdhil17/fdhil17', { token: env.GITHUB_TOKEN });
    if (data.private === false && data.visibility === 'public') return env.GITHUB_TOKEN;
  }
  return undefined;
}
