// Pass criteria from the legacy system (category_tb): P = regular, Q = transfer.
// Students with no level group are treated as regular.
export const REQUIRED_HOURS_BY_LEVEL = {
  P: { group1: 72, group2: 72, group3: 36 },
  Q: { group1: 36, group2: 36, group3: 18 },
};

export const requiredHoursFor = (levelGroup: string | null | undefined) =>
  levelGroup === 'Q' ? REQUIRED_HOURS_BY_LEVEL.Q : REQUIRED_HOURS_BY_LEVEL.P;
