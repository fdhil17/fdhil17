# FDHIL17 Arcade Terminal setup

## Statistics data and updates

The cards are snapshots generated from GitHub's APIs. Public Repositories and Followers use the current public user record. Stars Earned sums stars received by owned public non-fork repositories, including this profile repository. Pull Requests and Issues Created count public items authored by `fdhil17` across GitHub Search. The activity window covers the most recent 12 months in UTC, through collection time on the end date.

Total Contributions uses GitHub GraphQL's contribution calendar only when the explicitly approved public-only `PROFILE_STATS_TOKEN` is configured. Restricted or ambiguous responses are rejected. Without that token, the card uses `N/A` or retains a previously marked public snapshot.

Language Analysis uses GitHub's reported language bytes across owned public repositories, excluding forks and `fdhil17/fdhil17`. The six highest byte totals are shown separately, with the remainder grouped into Other. Percentages use total eligible bytes, and colors come from [GitHub Linguist](https://github.com/github-linguist/linguist/blob/main/lib/linguist/languages.yml).

The [update workflow](../.github/workflows/update-stats.yml) runs on the default branch at 17:00 UTC (00:00 WIB) or via **Run workflow**. GitHub Actions must be enabled and its publishing job must be allowed to write to the default branch. The built-in `GITHUB_TOKEN` serves public REST requests and publishes the two generated cards. For GraphQL contribution totals, optionally add a **`PROFILE_STATS_TOKEN`** Actions repository secret using a fine-grained personal access token with public repository access only, with no additional repository or account permissions. Set the repository variable `CONTRIBUTIONS_PUBLIC_ONLY=1` only after confirming its access is public-only. The optional token is used only for GraphQL.

Run `node --test tests/github-stats.test.mjs` and `node scripts/generate-stats.mjs` locally with Node.js 24. The generator separates API collection from SVG rendering and uses built-in Node.js modules. Failed API collection leaves both cards untouched. The activity dates stay with the saved snapshot when metric values are unchanged, so the schedule does not commit a date-only update.

## Contribution data and updates

The arena uses GitHub GraphQL's contribution calendar for the latest 12 months in UTC. It preserves each date and GitHub intensity level. The arcade character temporarily dims visited activity cells. Reduced motion shows the unchanged calendar.

The [update workflow](../.github/workflows/update-contributions.yml) runs daily at 17:30 UTC (00:30 WIB), with a manual trigger. It shares the statistics publishing concurrency group. Its default credential is the repository-scoped `GITHUB_TOKEN` on the public profile repository. If GraphQL rejects that credential, set the repository variable `CONTRIBUTIONS_PUBLIC_ONLY` to `1` only after confirming the existing `PROFILE_STATS_TOKEN` is a fine-grained token with public repository access only, no private repository access, and no additional permissions. Both collectors reject restricted or ambiguous responses. A zero `restrictedContributionsCount` only means no inaccessible contributions were reported. It cannot detect private activity visible to an overprivileged token. The security boundary is the repository-scoped token on the public repository or the operator-verified public-only token. A failed request leaves the previous SVG in place.

Arcade calendar concept inspired by [abozanona/pacman-contribution-graph](https://github.com/abozanona/pacman-contribution-graph). The renderer, sprites, and movement logic were implemented independently.

## Troubleshooting

An unavailable contribution calendar leaves the existing SVG unchanged. If a first generation cannot authenticate, the arena shows a waiting screen. A 401 or 403 requires checking token access, repository visibility, or rate limits before retrying. Run all local checks with `node --test`. Workflow publishing requires write access to the default branch.

## PERLAHAN attribution

The card points to the collaborative project repository. FDHIL17 contributed backend work on authentication, role-based access, land recommendations, application and payment workflows, and feature tests. These details refer to the contribution branch. [PERLAHAN backend contribution branch](https://github.com/perlahan-app-team/perlahan-app/tree/backend/fadhil)

## Icon sources and licenses

The 34 independently linked technology images use transparent animated wrappers. The wrappers embed 31 original vector artworks from [Skill Icons](https://github.com/tandpfun/skill-icons), with SVG IDs and references namespaced. The [MIT notice](../assets/tech/SKILL-ICONS-LICENSE.txt) is included. Hasura, Streamlit, and Railway use the [verified fallback assets and notices](../assets/tech/LICENSES.txt).
