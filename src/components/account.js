export function initAccount({ account, importGuestLibrary }) {
  const dialog = document.querySelector('#woopLogin');
  const trigger = document.querySelector('.login-button');
  const title = dialog.querySelector('h2');
  const close = dialog.querySelector('[method="dialog"]');
  close.insertAdjacentHTML('beforebegin', `
    <p class="account-intro">Đăng nhập để giữ những bài hát yêu thích bên bạn.</p>
    <p class="account-availability" hidden></p>
    <button type="button" class="account-retry" data-retry-account hidden>Thử kết nối lại</button>
    <div class="account-modes" role="group" aria-label="Tài khoản">
      <button type="button" data-account-mode="login" aria-pressed="true">Đăng nhập</button>
      <button type="button" data-account-mode="register" aria-pressed="false">Đăng ký</button>
    </div>
    <form class="account-form">
      <label>Tên đăng nhập<input name="username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]{3,24}" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="accountUsernameHint"></label>
      <small id="accountUsernameHint">3–24 chữ cái không dấu, số hoặc dấu gạch dưới (_).</small>
      <label>Mật khẩu<input type="password" name="password" required minlength="12" maxlength="128" autocomplete="current-password" placeholder="Tối thiểu 12 ký tự"></label>
      <label class="account-confirm" hidden>Nhập lại mật khẩu<input type="password" name="confirmation" maxlength="128" autocomplete="new-password"></label>
      <button type="button" class="account-password-toggle" aria-pressed="false">Hiện mật khẩu</button>
      <button class="account-submit" type="submit">Đăng nhập</button>
    </form>
    <div class="account-details" hidden>
      <p class="account-username"></p>
      <div class="account-actions">
        <button type="button" data-sync-library>Đồng bộ thư viện</button>
        <button type="button" data-import-library>Sao chép thư viện trên máy này</button>
        <button type="button" data-sign-out>Đăng xuất</button>
      </div>
    </div>
    <p class="account-message" role="status" aria-live="polite" aria-atomic="true"></p>`);

  const $ = (selector) => dialog.querySelector(selector);
  const availability = $('.account-availability');
  const modes = $('.account-modes');
  const form = $('.account-form');
  const username = form.elements.username;
  const password = form.elements.password;
  const confirmation = form.elements.confirmation;
  const reveal = $('.account-password-toggle');
  const submit = $('.account-submit');
  const details = $('.account-details');
  const message = $('.account-message');
  let mode = 'login';
  let busy = false;

  function render() {
    const user = account.user;
    const unavailable = account.status === 'static';
    const failed = account.status === 'error';
    const registering = mode === 'register';
    trigger.textContent = user ? 'Tài khoản' : 'Đăng nhập';
    title.textContent = user ? 'Tài khoản' : mode === 'login' ? 'Đăng nhập' : 'Đăng ký';
    $('.account-intro').hidden = Boolean(user);
    $('.account-intro').textContent = registering ? 'Tạo một góc riêng cho gu âm nhạc của bạn.' : 'Đăng nhập để giữ những bài hát yêu thích bên bạn.';
    availability.hidden = !unavailable && !failed;
    availability.textContent = unavailable ? 'Tài khoản chưa khả dụng ở địa chỉ này. Bạn vẫn có thể nghe nhạc và lưu thư viện trên thiết bị.' : failed ? 'Chưa kết nối được tài khoản. Hãy kiểm tra kết nối rồi thử lại.' : '';
    $('[data-retry-account]').hidden = !unavailable && !failed;
    $('[data-retry-account]').disabled = busy;
    modes.hidden = form.hidden = Boolean(user) || unavailable;
    details.hidden = !user;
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
    submit.textContent = mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản';
    submit.disabled = busy || account.status === 'checking';
    $('.account-username').textContent = user ? `Bạn đang đăng nhập với tên ${user.username}.` : '';
    $('[data-sync-library]').disabled = busy || account.status === 'checking';
    $('[data-import-library]').disabled = busy || account.status !== 'ready';
    $('[data-sign-out]').disabled = busy;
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
    void action(() => account.authenticate(mode, values), mode === 'login' ? 'Đã đăng nhập.' : 'Đã tạo tài khoản.');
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
  dialog.addEventListener('close', () => { clearPasswords(); if (!busy) message.textContent = ''; });
  account.subscribe(render);
  render();
}
