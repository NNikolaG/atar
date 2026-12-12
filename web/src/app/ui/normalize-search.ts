export function normalizeSearch(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'dj');
}

export function searchMatcher(query: string) {
  const terms = normalizeSearch(query).split(/\s+/);
  return (value: string) => {
    const text = normalizeSearch(value);
    return terms.every(term => text.includes(term));
  };
}
