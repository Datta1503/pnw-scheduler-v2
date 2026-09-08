import { toZonedTime } from "date-fns-tz";
import { TIME_ZONE } from "@/lib/report-time";

export const TABS = ["upcoming", "today", "history"];
export const PER_PAGE = 10;

export function localDayKey(value, now) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const zoned = toZonedTime(date, TIME_ZONE);
  const year = zoned.getFullYear();
  const month = String(zoned.getMonth() + 1).padStart(2, "0");
  const day = String(zoned.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function tabFor(game, now) {
  const reference = now instanceof Date ? now : new Date(now || Date.now());
  const startsAt =
    game.startsAt instanceof Date ? game.startsAt : new Date(game.startsAt);

  if (localDayKey(startsAt) === localDayKey(reference)) return "today";
  return startsAt.getTime() >= reference.getTime() ? "upcoming" : "history";
}

export function countByTab(games, now) {
  const counts = { upcoming: 0, today: 0, history: 0 };
  for (const game of games || []) {
    counts[tabFor(game, now)] += 1;
  }
  return counts;
}

export function filterAndPage(games, options) {
  const settings = options || {};
  const tab = TABS.includes(settings.tab) ? settings.tab : "upcoming";
  const now = settings.now instanceof Date ? settings.now : new Date();
  const perPage = Math.max(1, Number(settings.perPage) || PER_PAGE);
  const list = Array.isArray(games) ? games : [];

  let matched = list.filter(function (game) {
    return tabFor(game, now) === tab;
  });

  if (settings.sportId) {
    const sportId = Number(settings.sportId);
    matched = matched.filter(function (game) {
      return game.sportId === sportId;
    });
  }

  const term = (settings.search || "").trim().toLowerCase();
  if (term) {
    matched = matched.filter(function (game) {
      const opponent = (game.opponent || "").toLowerCase();
      const sport = game.sport && game.sport.name
        ? game.sport.name.toLowerCase()
        : "";
      const venue = game.location && game.location.name
        ? game.location.name.toLowerCase()
        : (game.venueText || "").toLowerCase();
      return (
        opponent.includes(term) || sport.includes(term) || venue.includes(term)
      );
    });
  }

  const descending = tab === "history";
  matched.sort(function (a, b) {
    const first = new Date(a.startsAt).getTime();
    const second = new Date(b.startsAt).getTime();
    return descending ? second - first : first - second;
  });

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Number(settings.page) || 1), totalPages);
  const start = (page - 1) * perPage;

  return {
    games: matched.slice(start, start + perPage),
    tab: tab,
    total: total,
    page: page,
    perPage: perPage,
    totalPages: totalPages,
  };
}
