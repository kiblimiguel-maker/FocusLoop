interface Ordered {
  id: string;
  sort_order: number;
  created_at: string;
}

/**
 * Neuer Platz für jedes Ziel. Sortiert werden nur die Ziele in `orderedIds`,
 * alle anderen (etwa gelöschte) behalten ihre Stelle dazwischen.
 */
export function applyOrder(goals: Ordered[], orderedIds: string[]) {
  const known = new Set(goals.map((goal) => goal.id));
  const next = orderedIds.filter((id) => known.has(id));
  const sortable = new Set(next);
  const current = [...goals].sort(
    (a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)
  );
  return new Map(current.map((goal, index) => [sortable.has(goal.id) ? next.shift()! : goal.id, index]));
}

export function moveItem<T>(items: T[], from: number, to: number) {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** An welche Stelle rutscht eine Karte, die um `dy` verschoben wurde? */
export function dropIndex(heights: number[], gap: number, from: number, dy: number) {
  let to = from;
  let edge = 0;
  if (dy > 0) {
    while (to < heights.length - 1 && dy > edge + (heights[to + 1] + gap) / 2) {
      to += 1;
      edge += heights[to] + gap;
    }
  } else {
    while (to > 0 && -dy > edge + (heights[to - 1] + gap) / 2) {
      to -= 1;
      edge += heights[to] + gap;
    }
  }
  return to;
}
