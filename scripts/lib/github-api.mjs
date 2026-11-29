
const API = 'https://api.github.com';
const COLORS = 'https://raw.githubusercontent.com/github-linguist/linguist/main/lib/linguist/languages.yml';
const DAY = 86_400_000;
const date = value => value.toISOString().slice(0, 10);

export function measurementPeriod(now) {
  const end = new Date(now);
  const start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), end.getUTCDate()));
  if (start.getUTCMonth() !== end.getUTCMonth()) start.setUTCDate(0);
  start.setUTCDate(start.getUTCDate() + 1);
  return { from: start.toISOString(), to: end.toISOString(), start: date(start), end: date(end) };
}

export function integer(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid ' + label);
  return value;
}

export async function apiRequest(url, { token, fetcher = fetch, method = 'GET', body } = {}) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'fdhil17-profile-stats' };
  if (token) headers.authorization = 'Bearer ' + token;
  if (body) headers['content-type'] = 'application/json';
  const response = await fetcher(url, {
    method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
    redirect: 'error',
  });
  if (!response.ok) {
    const limited = response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0' ||
      response.headers.has('retry-after');
    throw new Error(new URL(url).pathname + ': HTTP ' + response.status +
      (limited ? ' (rate limited; retry after the limit resets)' : ''));
  }
  return { data: await response.json(), link: response.headers.get('link') };
}

function nextPage(link) {
  const next = link?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
  if (!next) return null;
  const url = new URL(next);
  if (url.origin !== API) throw new Error('Unexpected GitHub pagination host');
  return url.href;
}

export function aggregateLanguages(repositories) {
  const totals = new Map();
  for (const row of repositories) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Invalid language response');
    for (const [name, value] of Object.entries(row)) {
      integer(value, 'language bytes');
      if (value) totals.set(name, integer((totals.get(name) ?? 0) + value, 'aggregate bytes'));
    }
  }
  const sorted = [...totals].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'));
  const total = integer(sorted.reduce((sum, [, bytes]) => sum + bytes, 0), 'total bytes');
  const leaders = sorted.slice(0, 6);
  if (sorted.length > 6) leaders.push(['Other', sorted.slice(6).reduce((sum, [, bytes]) => sum + bytes, 0)]);
  return { total, rows: leaders.map(([name, bytes]) => ({ name, bytes, percent: bytes / total * 100 })) };
}

export function parseColors(source) {
  const colors = new Map();
  let name;
  for (const line of source.split(/\r?\n/)) {
    const key = line.match(/^([^\s#].*):\s*$/)?.[1];
    if (key) name = key.replace(/^(['"])(.*)\1$/, '$2');
    const color = line.match(/^  color: ['"]?(#[\da-f]{6})['"]?\s*$/i)?.[1];
    if (name && color) colors.set(name, color);
  }
  if (colors.size < 100) throw new Error('Invalid GitHub Linguist color catalog');
  return colors;
}

// These flags can detect restricted activity; zero does not establish token permissions.
export function requireUnrestrictedCollection(collection) {
  if (collection?.restrictedContributionsCount !== 0 || collection.hasAnyRestrictedContributions !== false) {
    throw new Error('Restricted contributions present or visibility unknown');
  }
}

export async function totalContributions(login, period, options) {
  const query = 'query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){restrictedContributionsCount hasAnyRestrictedContributions contributionCalendar{totalContributions}}}}';
  const start = new Date(period.from).getTime();
  const end = new Date(period.to).getTime();
  let total = 0;
  // Split leap-spanning intervals at UTC midnight so each query is at most 365 days.
  for (let from = start; from <= end; from += 365 * DAY) {
    const to = Math.min(end, from + 365 * DAY - 1);
    const { data } = await apiRequest(API + '/graphql', {
      ...options, method: 'POST',
      body: { query, variables: { login, from: new Date(from).toISOString(), to: new Date(to).toISOString() } },
    });
    if (data.errors?.length) throw new Error('GitHub GraphQL contribution query failed');
    const collection = data.data?.user?.contributionsCollection;
    requireUnrestrictedCollection(collection);
    total += integer(collection.contributionCalendar?.totalContributions, 'contributions');
  }
  return total;
}

export async function collect(login, { token, profileToken, now = new Date(), fetcher = fetch } = {}) {
  const user = encodeURIComponent(login);
  const options = { token, fetcher };
  const get = endpoint => apiRequest(API + endpoint, options);
  const period = measurementPeriod(now);
  const profile = (await get('/users/' + user)).data;
  const repositories = [];
  const ids = new Set();
  let url = API + '/users/' + user + '/repos?type=owner&per_page=100';
  const visited = new Set();
  while (url) {
    if (visited.has(url)) throw new Error('Repeated GitHub pagination URL');
    visited.add(url);
    const page = await apiRequest(url, options);
    if (!Array.isArray(page.data)) throw new Error('Invalid repositories response');
    for (const repo of page.data) {
      if (repo.private !== false || repo.owner?.login?.toLowerCase() !== login.toLowerCase()) continue;
      if (typeof repo.name !== 'string' || typeof repo.fork !== 'boolean') throw new Error('Invalid repository metadata');
      if (ids.has(integer(repo.id, 'repository ID'))) throw new Error('Duplicate repository in pagination');
      ids.add(repo.id);
      repositories.push(repo);
    }
    url = nextPage(page.link);
  }
  const publicRepos = integer(profile.public_repos, 'public repositories');
  if (repositories.length !== publicRepos) throw new Error('Public repository count changed during collection');
  const nonForks = repositories.filter(repo => !repo.fork);
  const eligible = nonForks.filter(repo => repo.name.toLowerCase() !== login.toLowerCase());
  const entries = [];
  for (const repo of eligible) {
    entries.push((await get('/repos/' + user + '/' + encodeURIComponent(repo.name) + '/languages')).data);
  }
  async function publicActivity(kind) {
    const query = 'author:' + login + ' is:public is:' + kind + ' created:' + period.start + '..' + period.end;
    const { data } = await get('/search/issues?per_page=1&q=' + encodeURIComponent(query));
    if (data.incomplete_results !== false) throw new Error('Incomplete GitHub search results');
    return integer(data.total_count, kind + ' count');
  }
  const pullRequests = await publicActivity('pr');
  const issues = await publicActivity('issue');
  const contributions = profileToken ? await totalContributions(login, period, { token: profileToken, fetcher }) : null;
  const languages = aggregateLanguages(entries);
  if (languages.rows.length) {
    const response = await fetcher(COLORS, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error('GitHub Linguist catalog: HTTP ' + response.status);
    const colors = parseColors(await response.text());
    for (const row of languages.rows) row.color = row.name === 'Other' ? '#8A8A8A' : colors.get(row.name) ?? '#8A8A8A';
  }
  return {
    stats: { login, period, contributions, publicRepos, pullRequests, issues,
      stars: integer(nonForks.reduce((sum, repo) => sum + integer(repo.stargazers_count, 'stars'), 0), 'total stars'),
      followers: integer(profile.followers, 'followers') },
    languages: { ...languages, repositoryCount: eligible.length },
  };
}
