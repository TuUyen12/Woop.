import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { pagesDestination, redirectDocument } from './pages-redirect.mjs';

const live = 'https://woop-music.vercel.app';
assert.equal(pagesDestination('/Woop./'), live + '/index.html');
assert.equal(pagesDestination('/Woop./index.html', '', '#charts'), live + '/index.html#charts');
assert.equal(pagesDestination('/Woop./albums.html', '?album=ai'), live + '/albums.html?album=ai');
assert.equal(pagesDestination('/Woop./login.html', '?next=%2FWoop.%2F'), live + '/login.html?next=%2Findex.html');
const albumReturn = new URL(pagesDestination('/Woop./login.html', '?mode=register&next=' + encodeURIComponent('/Woop./albums.html?album=ai#tracks')));
assert.equal(albumReturn.searchParams.get('mode'), 'register');
assert.equal(albumReturn.searchParams.get('next'), '/albums.html?album=ai#tracks');
for (const next of ['https://attacker.example/', '//attacker.example/', 'javascript:alert(1)', '/another-app/', '/Woop./login.html', 'https://user:password@tuuyen12.github.io/Woop./']) {
  const result = new URL(pagesDestination('/Woop./login.html', '?next=' + encodeURIComponent(next)));
  assert.equal(result.origin, live);
  assert.equal(result.searchParams.has('next'), false, `Unsafe return link: ${next}`);
}
for (const page of ['index.html', 'albums.html', 'login.html']) {
  const document = redirectDocument(page);
  assert.match(document, /<noscript><meta http-equiv="refresh"/);
  const script = document.match(/<script>([\s\S]*?)<\/script>/)[1];
  let replaced;
  runInNewContext(script, {
    URL, Map,
    location: { pathname: '/Woop./' + page, search: '?mode=register', hash: '#section', replace: (value) => { replaced = value; } }
  });
  assert.equal(replaced, `${live}/${page}?mode=register#section`, 'The published inline script forwards the actual page context');
}
console.log('GitHub Pages redirects passed: legacy login URL, home/album context, registration mode, no-JavaScript fallback and redirect safety.');
