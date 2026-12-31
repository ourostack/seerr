# Why this fork exists

Unsupported. For everyone else, use [seerr-team/seerr](https://github.com/seerr-team/seerr).

TMDB sometimes lists a new run of a show as a show of its own, while TheTVDB, which Sonarr uses, keeps it as a later season of the old one. The 2026 Grand Tour is one: a separate show on TMDB (329471), season 7 of the 2016 show on TheTVDB (314087). Released Seerr (checked on 3.5.2) then asks you to pick a match, and sends season 1 of what you pick, which is the wrong show.

The `ouro` branch is upstream's `develop` plus:

1. Upstream's own open work on this, unchanged: [#3489](https://github.com/seerr-team/seerr/pull/3489), [#3490](https://github.com/seerr-team/seerr/pull/3490), [#3494](https://github.com/seerr-team/seerr/pull/3494), [#3495](https://github.com/seerr-team/seerr/pull/3495) and [#3496](https://github.com/seerr-team/seerr/pull/3496). It refuses to send a season it can't confirm, and lets an admin map the season by hand.
2. Ours: the match and the season are found without asking. `server/lib/seasonMatcher.ts` compares the days each episode aired. It only acts when exactly one of the series Sonarr offers fits, for every season of the show. Otherwise you're asked, as before.

Upstream's workflows are removed; `.github/workflows/ouro-image.yml` tests the branch and builds `ghcr.io/ourostack/seerr:<commit>`.

## When to drop it

Once a Seerr release has the five pull requests above, only part 2 is left here. Move back to `ghcr.io/seerr-team/seerr` when a release also matches by itself.

Before moving, back up `config/`. The branch carries database migrations upstream hasn't merged yet. If upstream renames them before merging, its version will try to add the same columns again, so try the new image on a copy of the database first.
