import assert from 'node:assert/strict';
import { accountPageUrl, accountReturnUrl } from '../src/utils/account-navigation.js';

for (const prefix of ['/', '/Woop./']) {
  const page = `https://woop.example${prefix}login.html`;
  const home = `https://woop.example${prefix}index.html`;
  const album = `https://woop.example${prefix}albums.html?album=ai#tracks`;
  assert.equal(accountReturnUrl(undefined, page), home);
  assert.equal(accountReturnUrl(album, page), album);
  assert.equal(accountReturnUrl('albums.html?album=ai#tracks', page), album);
  assert.equal(accountReturnUrl(`${prefix}#discover`, page), `https://woop.example${prefix}#discover`);
  const link = new URL(accountPageUrl(album, page));
  assert.equal(link.origin, 'https://woop.example');
  assert.equal(link.pathname, `${prefix}login.html`);
  assert.equal(accountReturnUrl(link.searchParams.get('next'), page), album);
  for (const bad of [
    'https://attacker.example/index.html', '//attacker.example/',
    'javascript:alert(1)', 'https://other:secret@woop.example' + prefix + 'index.html',
    'https://woop.example/another-project/index.html', page,
    'https://woop.example' + prefix + 'api/logout', 'http://[invalid',
    prefix + '%2F%2Fattacker.example', 'data:text/html,hello'
  ]) assert.equal(accountReturnUrl(bad, page), home, `Unsafe return destination: ${bad}`);
}
console.log('Account navigation passed: local return destinations, album context, repository subpaths and external/invalid redirect rejection.');
