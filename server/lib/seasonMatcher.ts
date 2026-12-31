import type { TmdbTvDetails } from '@server/api/themoviedb/interfaces';
import type Tvdb from '@server/api/tvdb';

const ONE_DAY = 24 * 60 * 60 * 1000;

export interface SeasonAirDates {
  seasonNumber: number;
  episodes: { episodeNumber: number; aired?: string | null }[];
}

interface SeasonSource {
  getTvSeason(args: { tvId: number; seasonNumber: number }): Promise<{
    episodes: { episode_number: number; air_date: string | null }[];
  }>;
}

const datedEpisodes = (season: SeasonAirDates): Map<number, number> =>
  new Map(
    season.episodes
      .filter((episode) => episode.aired)
      .map((episode) => [
        episode.episodeNumber,
        Date.parse(episode.aired as string),
      ])
  );

// a broadcast after midnight can land a calendar day apart
const airedTogether = (a: SeasonAirDates, b: SeasonAirDates): boolean => {
  const left = datedEpisodes(a);
  const right = datedEpisodes(b);

  return (
    left.size > 0 &&
    left.size === right.size &&
    [...left].every(
      ([episodeNumber, aired]) =>
        Math.abs((right.get(episodeNumber) ?? NaN) - aired) <= ONE_DAY
    )
  );
};

/**
 * Pairs each wanted season with the one season whose episodes all aired on the
 * same days. Returns null unless every season has exactly one such partner.
 */
export const matchSeasons = (
  wanted: SeasonAirDates[],
  candidates: SeasonAirDates[]
): Map<number, number> | null => {
  const matches = new Map<number, number>();

  for (const season of wanted) {
    const partners = candidates.filter((candidate) =>
      airedTogether(season, candidate)
    );

    if (partners.length !== 1) {
      return null;
    }

    matches.set(season.seasonNumber, partners[0].seasonNumber);
  }

  return matches.size > 0 && new Set(matches.values()).size === matches.size
    ? matches
    : null;
};

export const getTmdbSeasonAirDates = async (
  tmdb: SeasonSource,
  tvId: number,
  seasonNumbers: number[]
): Promise<SeasonAirDates[]> => {
  const seasons: SeasonAirDates[] = [];

  for (const seasonNumber of seasonNumbers) {
    const season = await tmdb.getTvSeason({ tvId, seasonNumber });

    seasons.push({
      seasonNumber,
      episodes: season.episodes.map((episode) => ({
        episodeNumber: episode.episode_number,
        aired: episode.air_date,
      })),
    });
  }

  return seasons;
};

/**
 * TMDB can list as its own show what TheTVDB keeps as a season of an older one.
 * Returns the only candidate series that holds every season of the show.
 */
export const findSeriesHoldingShow = async ({
  tmdb,
  tvdb,
  show,
  candidates,
}: {
  tmdb: SeasonSource;
  tvdb: Pick<Tvdb, 'getOfficialSeasonAirDates'>;
  show: Pick<TmdbTvDetails, 'id' | 'seasons'>;
  candidates: number[];
}): Promise<number | null> => {
  const wanted = await getTmdbSeasonAirDates(
    tmdb,
    show.id,
    show.seasons
      .filter((season) => season.season_number > 0 && season.episode_count > 0)
      .map((season) => season.season_number)
  );
  const matches: number[] = [];

  for (const tvdbId of new Set(candidates)) {
    if (matchSeasons(wanted, await tvdb.getOfficialSeasonAirDates(tvdbId))) {
      matches.push(tvdbId);
    }
  }

  return matches.length === 1 ? matches[0] : null;
};
