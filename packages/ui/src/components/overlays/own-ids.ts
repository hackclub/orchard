export const ownIds = <T extends Record<string, string>>(ids: T, uid: string) =>
  Object.fromEntries(Object.entries(ids).map(([part, id]) => [part, `${uid}-${id}`])) as T;
