export function initAccount({ account, importGuestLibrary }) {
  const dialog = document.querySelector('#woopLogin');
  const trigger = document.querySelector('.login-button');
  const title = dialog.querySelector('h2');
  const close = dialog.querySelector('[method="dialog"]');
  close.insertAdjacentHTML('beforebegin', `
    <p class="account-availability" hidden></p>
    <div class="account-modes" role="group" aria-label="Tài khoản">
      <button type="button" data-account-mode="login" aria-pressed="true">Đăng nhập</button>
      <button type="button" data-account-mode="register" aria-pressed="false">Đăng ký</button>
    </div>
    <form class="account-form">
      <label>Tên đăng nhập<input name="username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]{3,24}" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label>Mật khẩu<input type="password" name="password" required minlength="12" maxlength="128" autocomplete="current-password" placeholder="Tối thiểu 12 ký tự"></label>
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
    <p class="account-message" role="status"></p>`);

  const $ = (selector) => dialog.querySelector(selector);
  const availability = $('.account-availability');
  const modes = $('.account-modes');
  const form = $('.account-form');
  const username = form.elements.username;
  const password = form.elements.password;
  const submit = $('.account-submit');
  const details = $('.account-details');
  const message = $('.account-message');
  let mode = 'login';
  let busy = false;

  function render() {
    const user = account.user;
    const unavailable = account.status === 'static';
    trigger.textContent = user ? 'Tài khoản' : 'Đăng nhập';
    title.textContent = user ? 'Tài khoản' : mode === 'login' ? 'Đăng nhập' : 'Đăng ký';
    availability.hidden = !unavailable;
    availability.textContent = unavailable ? 'Bản web này chỉ lưu thư viện trên thiết bị. Tài khoản sử dụng ở bản Woop có máy chủ.' : '';
    modes.hidden = form.hidden = Boolean(user) || unavailable;
    details.hidden = !user;
    for (const button of modes.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.accountMode === mode));
    password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    submit.textContent = mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản';
    submit.disabled = busy || account.status === 'checking';
    $('.account-username').textContent = user ? `Bạn đang đăng nhập với tên ${user.username}.` : '';
    $('[data-sync-library]').disabled = busy || account.status === 'checking';
    $('[data-import-library]').disabled = busy || account.status !== 'ready';
    $('[data-sign-out]').disabled = busy;
  }

  async function action(task, success) {
    if (busy) return;
    busy = true;
    message.textContent = 'Đang xử lý…';
    render();
    try {
      await task();
      message.textContent = account.status === 'error' ? 'Chưa tải được thư viện tài khoản. Hãy đồng bộ lại.' : success;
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
    password.value = '';
    message.textContent = '';
    render();
    username.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = { username: username.value, password: password.value };
    password.value = '';
    void action(() => account.authenticate(mode, values), mode === 'login' ? 'Đã đăng nhập.' : 'Đã tạo tài khoản.');
  });
  $('[data-sync-library]').onclick = () => { void action(account.refresh, 'Đã đồng bộ thư viện.'); };
  $('[data-import-library]').onclick = () => { void action(importGuestLibrary, 'Đã sao chép thư viện trên thiết bị vào tài khoản.'); };
  $('[data-sign-out]').onclick = () => { void action(account.signOut, 'Đã đăng xuất.'); };
  dialog.addEventListener('close', () => { password.value = ''; if (!busy) message.textContent = ''; });
  account.subscribe(render);
  render();
}
