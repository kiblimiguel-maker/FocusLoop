export const GOAL_TITLE_MAX_LENGTH = 96;
export const GOAL_CATEGORY_MAX_LENGTH = 40;

interface GoalInputLike {
  title: string;
  category?: string;
  icon?: string;
  color?: string;
}

function collapseWhitespace(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function isHexColor(value: string | undefined) {
  return Boolean(value && /^#[0-9a-f]{6}$/i.test(value));
}

export function normalizeGoalInput(input: GoalInputLike): GoalInputLike | null {
  const title = collapseWhitespace(input.title).slice(0, GOAL_TITLE_MAX_LENGTH);
  if (!title) return null;

  const category = collapseWhitespace(input.category ?? '').slice(0, GOAL_CATEGORY_MAX_LENGTH);
  const icon = collapseWhitespace(input.icon ?? '');
  const color = input.color?.trim();

  return {
    title,
    category,
    icon: icon || undefined,
    color: isHexColor(color) ? color : undefined,
  };
}
