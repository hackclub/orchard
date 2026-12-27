type Attributes = Record<string, unknown>;

export function withHandlers(own: Attributes, added: Attributes): Attributes {
  const merged: Attributes = { ...own, ...added };
  for (const key of Object.keys(added)) {
    const [first, second] = [own[key], added[key]];
    if (!key.startsWith('on') || typeof first !== 'function' || typeof second !== 'function')
      continue;
    merged[key] = (event: Event) => {
      first(event);
      if (!event.defaultPrevented) second(event);
    };
  }
  return merged;
}
