export function normalizeSearch(value) {
  return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('vi').replace(/đ/g, 'd').trim();
}

export function artistNames(name) {
  return name.split(/\s+(?:&|feat\.?|featuring)\s+/i).map((part) => part.trim()).filter(Boolean);
}
