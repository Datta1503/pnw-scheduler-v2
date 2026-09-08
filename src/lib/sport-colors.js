export const DEFAULT_COLOR = "slate";

export const SPORT_COLORS = [
  {
    token: "red",
    label: "Red",
    pill: "bg-red-100 text-red-800 ring-1 ring-red-200",
    block: "bg-red-500 text-white",
    dot: "bg-red-500",
    swatch: "bg-red-500",
  },
  {
    token: "orange",
    label: "Orange",
    pill: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
    block: "bg-orange-500 text-white",
    dot: "bg-orange-500",
    swatch: "bg-orange-500",
  },
  {
    token: "amber",
    label: "Amber",
    pill: "bg-amber-100 text-amber-900 ring-1 ring-amber-200",
    block: "bg-amber-500 text-black",
    dot: "bg-amber-500",
    swatch: "bg-amber-500",
  },
  {
    token: "lime",
    label: "Lime",
    pill: "bg-lime-100 text-lime-900 ring-1 ring-lime-200",
    block: "bg-lime-600 text-white",
    dot: "bg-lime-600",
    swatch: "bg-lime-600",
  },
  {
    token: "emerald",
    label: "Emerald",
    pill: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
    block: "bg-emerald-600 text-white",
    dot: "bg-emerald-600",
    swatch: "bg-emerald-600",
  },
  {
    token: "teal",
    label: "Teal",
    pill: "bg-teal-100 text-teal-800 ring-1 ring-teal-200",
    block: "bg-teal-600 text-white",
    dot: "bg-teal-600",
    swatch: "bg-teal-600",
  },
  {
    token: "sky",
    label: "Sky",
    pill: "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
    block: "bg-sky-600 text-white",
    dot: "bg-sky-600",
    swatch: "bg-sky-600",
  },
  {
    token: "blue",
    label: "Blue",
    pill: "bg-blue-100 text-blue-800 ring-1 ring-blue-200",
    block: "bg-blue-600 text-white",
    dot: "bg-blue-600",
    swatch: "bg-blue-600",
  },
  {
    token: "violet",
    label: "Violet",
    pill: "bg-violet-100 text-violet-800 ring-1 ring-violet-200",
    block: "bg-violet-600 text-white",
    dot: "bg-violet-600",
    swatch: "bg-violet-600",
  },
  {
    token: "rose",
    label: "Rose",
    pill: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
    block: "bg-rose-600 text-white",
    dot: "bg-rose-600",
    swatch: "bg-rose-600",
  },
  {
    token: "slate",
    label: "Slate",
    pill: "bg-slate-100 text-slate-800 ring-1 ring-slate-200",
    block: "bg-slate-600 text-white",
    dot: "bg-slate-600",
    swatch: "bg-slate-600",
  },
];

const BY_TOKEN = new Map(SPORT_COLORS.map((color) => [color.token, color]));

export const COLOR_TOKENS = SPORT_COLORS.map((color) => color.token);

export function isValidColor(token) {
  return BY_TOKEN.has(token);
}

export function getColor(token) {
  return BY_TOKEN.get(token) ?? BY_TOKEN.get(DEFAULT_COLOR);
}

export function pillClass(token) {
  return getColor(token).pill;
}

export function blockClass(token) {
  return getColor(token).block;
}

export function dotClass(token) {
  return getColor(token).dot;
}

export function nextUnusedColor(usedTokens = []) {
  const used = new Set(usedTokens);
  const free = COLOR_TOKENS.find(
    (token) => token !== DEFAULT_COLOR && !used.has(token)
  );
  return free ?? DEFAULT_COLOR;
}
