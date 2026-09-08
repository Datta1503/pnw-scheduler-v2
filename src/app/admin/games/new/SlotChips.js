"use client";

export default function SlotChips(props) {
  const items = props.items || [];
  const counts = props.counts || {};

  function setCount(id, next) {
    const updated = { ...counts };
    if (next <= 0) {
      delete updated[id];
    } else {
      updated[id] = Math.min(next, 20);
    }
    props.onChange(updated);
  }

  if (items.length === 0) {
    return <p className="text-sm text-neutral-500">{props.emptyText}</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map(function (item) {
        const count = counts[item.id] || 0;
        const chosen = count > 0;

        if (!chosen) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={function () {
                setCount(item.id, 1);
              }}
              className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm font-medium text-neutral-700 transition hover:border-neutral-900 hover:bg-neutral-50"
            >
              {item.name}
            </button>
          );
        }

        return (
          <span
            key={item.id}
            className="flex items-center gap-1 rounded-full border border-neutral-900 bg-neutral-900 py-1 pl-3 pr-1 text-sm font-medium text-white"
          >
            {item.name}
            <span className="ml-1 flex items-center gap-0.5 rounded-full bg-white/15 px-1">
              <button
                type="button"
                aria-label={"One fewer " + item.name}
                onClick={function () {
                  setCount(item.id, count - 1);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-white/20"
              >
                &minus;
              </button>
              <span className="min-w-4 text-center tabular-nums">{count}</span>
              <button
                type="button"
                aria-label={"One more " + item.name}
                onClick={function () {
                  setCount(item.id, count + 1);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-white/20"
              >
                +
              </button>
            </span>
          </span>
        );
      })}
    </div>
  );
}
