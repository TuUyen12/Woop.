import { accountPageUrl, accountReturnUrl } from '../utils/account-navigation.js';

export function initAccount({ account, importGuestLibrary, onAuthenticated }) {
  const trigger = document.querySelector('.login-button');
  if (trigger) {
    const updateLink = () => {
      trigger.textContent = account.user ? 'Tài khoản' : 'Đăng nhập';
      trigger.href = accountPageUrl(location.href);
    };
    account.subscribe(updateLink);
    window.addEventListener('woop:navigate', updateLink);
    window.addEventListener('hashchange', updateLink);
    updateLink();
  }

  const panel = document.querySelector('[data-account-panel]');
  if (!panel) return;
  const $ = (selector) => panel.querySelector(selector);
  const title = $('h1');
  const availability = $('.account-availability');
  const modes = document.querySelector('.account-modes');
  const form = $('.account-form');
  const username = form.elements.username;
  const password = form.elements.password;
  const confirmation = form.elements.confirmation;
  const reveal = $('.account-password-toggle');
  const submit = $('.account-submit');
  const details = $('.account-details');
  const message = $('.account-message');
  const googleButton = $('[data-google-login]');
  const googleStatus = $('.account-google-status');
  let googleReady = false;
  let mode = new URLSearchParams(location.search).get('mode') === 'register' ? 'register' : 'login';
  let busy = false;

  function render() {
    const user = account.user;
    const unavailable = account.status === 'static';
    const failed = account.status === 'error';
    const registering = mode === 'register';
    title.querySelector('.account-title-lead').textContent = user ? 'Góc nhạc' : registering ? 'Tạo tài khoản' : 'Đăng nhập';
    title.querySelector('.account-title-join').textContent = user || registering ? '' : ' vào';
    title.querySelector('.account-title-end').textContent = user ? 'của riêng bạn.' : registering ? 'cho gu nhạc của bạn.' : 'góc nhạc của bạn.';
    document.title = `${user ? 'Tài khoản' : registering ? 'Đăng ký' : 'Đăng nhập'} · WOOP.`;
    $('.account-intro').textContent = user ? 'Thư viện của bạn, luôn ở đây.' : registering
      ? 'Lưu những bài hát yêu thích. Khám phá thêm những điều hợp gu.'
      : 'Những bài hát yêu thích. Những playlist riêng. Tất cả ở một nơi.';
    availability.hidden = !unavailable && !failed;
    availability.textContent = unavailable ? 'Tài khoản chưa khả dụng ở địa chỉ này. Bạn vẫn có thể nghe nhạc và lưu thư viện trên thiết bị.'
      : failed ? 'Chưa kết nối được tài khoản. Hãy kiểm tra kết nối rồi thử lại.' : '';
    $('[data-retry-account]').hidden = !unavailable && !failed;
    $('[data-retry-account]').disabled = busy;
    modes.hidden = form.hidden = Boolean(user) || unavailable;
    $('.account-entry').hidden = Boolean(user) || unavailable;
    details.hidden = !user;
    const messageHost = user || unavailable ? details.parentElement : $('.account-form-column');
    if (message.parentElement !== messageHost) messageHost.append(message);
    for (const button of modes.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.accountMode === mode));
      button.disabled = busy;
    }
    $('.account-confirm').hidden = !registering;
    confirmation.required = registering;
    for (const input of [username, password, confirmation]) input.disabled = busy;
    reveal.disabled = busy;
    password.autocomplete = registering ? 'new-password' : 'current-password';
    form.setAttribute('aria-busy', String(busy || account.status === 'checking'));
    submit.querySelector('.account-submit-label').textContent = registering ? 'Tạo tài khoản' : 'Đăng nhập';
    submit.disabled = busy || account.status === 'checking';
    $('.account-username').textContent = user ? `Bạn đang đăng nhập với tên ${user.displayName || user.username}.` : '';
    googleButton.disabled = !googleReady || busy || account.status === 'checking';
    $('[data-sync-library]').disabled = busy || account.status === 'checking';
    $('[data-import-library]').disabled = busy || account.status !== 'ready';
    $('[data-sign-out]').disabled = busy;
    if (!busy && account.status === 'checking' && !message.textContent) message.textContent = 'Đang kiểm tra phiên đăng nhập…';
    else if (account.status !== 'checking' && message.textContent === 'Đang kiểm tra phiên đăng nhập…') message.textContent = '';
  }

  function clearPasswords() {
    password.value = confirmation.value = '';
    confirmation.setCustomValidity('');
    password.type = confirmation.type = 'password';
    reveal.textContent = 'Hiện mật khẩu';
    reveal.setAttribute('aria-pressed', 'false');
  }

  async function action(task, success) {
    if (busy) return;
    busy = true;
    message.textContent = 'Đang xử lý…';
    render();
    try {
      await task();
      message.textContent = account.status === 'error' ? 'Chưa kết nối được tài khoản. Hãy thử lại.'
        : account.status === 'static' ? 'Tài khoản chưa khả dụng ở địa chỉ này.' : success;
    } catch (error) {
      message.textContent = error.message || 'Chưa thực hiện được. Hãy thử lại.';
    } finally {
      busy = false;
      render();
    }
  }

  modes.addEventListener('click', (event) => {
    const button = event.target.closest('[data-account-mode]');
    if (!button || busy) return;
    mode = button.dataset.accountMode;
    const url = new URL(location.href);
    if (mode === 'register') url.searchParams.set('mode', 'register');
    else url.searchParams.delete('mode');
    history.replaceState(history.state, '', url);
    clearPasswords();
    message.textContent = '';
    render();
    username.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy || account.status === 'checking') return;
    const mismatch = mode === 'register' && confirmation.value !== password.value;
    confirmation.setCustomValidity(mismatch ? 'Mật khẩu nhập lại chưa khớp.' : '');
    if (mismatch) {
      message.textContent = 'Mật khẩu nhập lại chưa khớp.';
      confirmation.focus();
      return;
    }
    if (!form.reportValidity()) return;
    const values = { username: username.value, password: password.value };
    clearPasswords();
    void action(async () => {
      await account.authenticate(mode, values);
      if (account.user && account.status === 'ready') onAuthenticated?.();
    }, mode === 'login' ? 'Đã đăng nhập.' : 'Đã tạo tài khoản.');
  });
  for (const input of [password, confirmation]) input.addEventListener('input', () => confirmation.setCustomValidity(''));
  reveal.addEventListener('click', () => {
    const visible = password.type === 'password';
    password.type = confirmation.type = visible ? 'text' : 'password';
    reveal.textContent = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
    reveal.setAttribute('aria-pressed', String(visible));
  });
  $('[data-retry-account]').onclick = () => { void action(account.refresh, 'Đã kết nối lại.'); };
  $('[data-sync-library]').onclick = () => { void action(account.refresh, 'Đã đồng bộ thư viện.'); };
  $('[data-import-library]').onclick = () => { void action(importGuestLibrary, 'Đã sao chép thư viện trên thiết bị vào tài khoản.'); };
  $('[data-sign-out]').onclick = () => { void action(account.signOut, 'Đã đăng xuất.'); };
  window.addEventListener('pagehide', clearPasswords);
  account.subscribe(render);
  render();
  const authMessages = {
    google_failed: 'Chưa đăng nhập được bằng Google. Vui lòng thử lại.',
    google_cancelled: 'Bạn đã hủy đăng nhập Google. Có thể thử lại khi sẵn sàng.',
    google_unavailable: 'Đăng nhập Google tạm thời chưa khả dụng. Vui lòng thử lại sau.'
  };
  const address = new URL(location.href);
  const authMessage = authMessages[address.searchParams.get('auth')];
  if (authMessage) {
    message.textContent = authMessage;
    address.searchParams.delete('auth');
    history.replaceState(history.state, '', address);
  }
  googleButton.addEventListener('click', () => {
    if (!googleReady || busy || account.status === 'checking') return;
    const next = new URL(accountReturnUrl(new URLSearchParams(location.search).get('next')));
    const target = new URL('./api/google-start', location.href);
    target.searchParams.set('next', next.pathname + next.search + next.hash);
    clearPasswords();
    location.assign(target.href);
  });
  void fetch('./api/auth-config', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) })
    .then(async (response) => {
      if (!response.ok) throw new Error('Unavailable');
      googleReady = (await response.json()).google === true;
    }).catch(() => { googleReady = false; })
    .finally(() => {
      googleStatus.textContent = googleReady ? 'Không cần tạo thêm mật khẩu.'
        : 'Đăng nhập Google tạm thời chưa khả dụng. Bạn có thể dùng tài khoản WOOP.';
      render();
    });
}
