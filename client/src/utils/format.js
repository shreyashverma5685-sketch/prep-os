export function pluralWord(count, singular, plural = `${singular}s`) {
  return Number(count) === 1 ? singular : plural;
}

export function pluralize(count, singular, plural = `${singular}s`) {
  const n = Number(count) || 0;
  return `${n} ${pluralWord(n, singular, plural)}`;
}
