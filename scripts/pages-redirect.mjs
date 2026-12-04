// GitHub Pages is a compatibility entry point for the full Vercel website.
export function pagesDestination(pathname, search = '', hash = '') {
  const source = new URL('https://tuuyen12.github.io/Woop./');
  const production = new URL('https://woop-music.vercel.app/');
  const routes = new Map([
    ['/Woop./', 'index.html'], ['/Woop./index.html', 'index.html'],
    ['/Woop./albums.html', 'albums.html'], ['/Woop./login.html', 'login.html']
  ]);
  const target = new URL(routes.get(pathname) || 'index.html', production);
  target.search = search;
  target.hash = hash;
  if (target.pathname === '/login.html' && target.searchParams.has('next')) {
    const value = target.searchParams.get('next');
    target.searchParams.delete('next');
    try {
      const next = new URL(value, source);
      let page;
      if (next.origin === source.origin) page = routes.get(next.pathname);
      else if (next.origin === production.origin && ['/', '/index.html', '/albums.html'].includes(next.pathname)) {
        page = next.pathname === '/albums.html' ? 'albums.html' : 'index.html';
      }
      if (['index.html', 'albums.html'].includes(page) && !next.username && !next.password) {
        target.searchParams.set('next', '/' + page + next.search + next.hash);
      }
    } catch { /* Invalid return links fall back to the production homepage. */ }
  }
  return target.href;
}

export function redirectDocument(page) {
  const destination = `https://woop-music.vercel.app/${page}`;
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Đang mở WOOP.</title>
  <link rel="canonical" href="${destination}">
  <script>location.replace((${pagesDestination.toString()})(location.pathname, location.search, location.hash));</script>
  <noscript><meta http-equiv="refresh" content="0;url=${destination}"></noscript>
  <style>body{margin:0;padding:12vh 24px;background:#fcf1e7;color:#171717;font:18px/1.6 system-ui,sans-serif;text-align:center}h1{font-size:48px;letter-spacing:-4px}a{color:inherit}</style>
</head>
<body><h1>WOOP.</h1><p>Đang mở không gian âm nhạc của bạn…</p><a href="${destination}">Tiếp tục đến WOOP ↗</a></body>
</html>
`;
}
