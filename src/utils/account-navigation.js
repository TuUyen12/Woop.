const loginPage = new URL('../login.html', import.meta.url);

export function accountReturnUrl(value, page = loginPage) {
  const base = new URL('.', page);
  const fallback = new URL('index.html', base);
  try {
    const target = new URL(value || fallback.href, base);
    const paths = [base.pathname, fallback.pathname, new URL('albums.html', base).pathname];
    if (target.origin === base.origin && target.protocol === base.protocol && !target.username && !target.password && paths.includes(target.pathname)) return target.href;
  } catch { /* Invalid or external return links lead back to Home. */ }
  return fallback.href;
}

export function accountPageUrl(current, page = loginPage) {
  const result = new URL(page);
  const target = new URL(accountReturnUrl(current, page));
  result.search = '';
  result.hash = '';
  result.searchParams.set('next', target.pathname + target.search + target.hash);
  return result.href;
}
