import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  findSeriesHoldingShow,
  matchSeasons,
  type SeasonAirDates,
} from '@server/lib/seasonMatcher';

const season = (
  seasonNumber: number,
  dates: (string | null)[]
): SeasonAirDates => ({
  seasonNumber,
  episodes: dates.map((aired, i) => ({ episodeNumber: i + 1, aired })),
});

describe('matchSeasons', () => {
  it('pairs a season with the one that aired on the same days', () => {
    assert.deepStrictEqual(
      matchSeasons(
        [season(1, ['2026-09-04', '2026-09-11'])],
        [
          season(1, ['2016-11-18', '2016-11-25']),
          season(7, ['2026-09-05', '2026-09-11']),
        ]
      ),
      new Map([[1, 7]])
    );
  });

  it('gives up when an episode aired on another day', () => {
    assert.strictEqual(
      matchSeasons(
        [season(1, ['2026-09-04', '2026-09-11'])],
        [season(7, ['2026-09-04', '2026-09-18'])]
      ),
      null
    );
  });

  it('gives up when the seasons differ in length', () => {
    assert.strictEqual(
      matchSeasons(
        [season(1, ['2026-09-04'])],
        [season(7, ['2026-09-04', '2026-09-04'])]
      ),
      null
    );
  });

  it('gives up when two seasons fit', () => {
    assert.strictEqual(
      matchSeasons(
        [season(1, ['2026-09-04'])],
        [season(7, ['2026-09-04']), season(8, ['2026-09-05'])]
      ),
      null
    );
  });

  it('gives up when one of the seasons has no partner', () => {
    assert.strictEqual(
      matchSeasons(
        [season(1, ['2026-09-04']), season(2, ['2027-09-04'])],
        [season(7, ['2026-09-04'])]
      ),
      null
    );
  });

  it('never matches seasons with no air dates', () => {
    assert.strictEqual(
      matchSeasons([season(1, [null])], [season(1, [null])]),
      null
    );
    assert.strictEqual(matchSeasons([], []), null);
  });
});

describe('findSeriesHoldingShow', () => {
  const find = (series: Record<number, SeasonAirDates[]>) =>
    findSeriesHoldingShow({
      tmdb: {
        getTvSeason: async () => ({
          episodes: [{ episode_number: 1, air_date: '2026-09-04' }],
        }),
      },
      tvdb: {
        getOfficialSeasonAirDates: async (tvdbId) => series[tvdbId],
      },
      show: {
        id: 1,
        seasons: [
          { season_number: 0, episode_count: 3 },
          { season_number: 1, episode_count: 1 },
          { season_number: 2, episode_count: 0 },
        ] as never,
      },
      candidates: Object.keys(series).map(Number),
    });

  it('returns the only series that holds the show', async () => {
    assert.strictEqual(
      await find({
        10: [season(1, ['2010-09-04'])],
        20: [season(1, ['2016-11-18']), season(7, ['2026-09-04'])],
      }),
      20
    );
  });

  it('returns null when two series hold it', async () => {
    assert.strictEqual(
      await find({
        10: [season(1, ['2026-09-04'])],
        20: [season(7, ['2026-09-04'])],
      }),
      null
    );
  });
});
