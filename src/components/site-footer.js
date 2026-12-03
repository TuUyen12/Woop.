export function initSiteFooter() {
  const footer = document.querySelector('.site-footer');
  footer.innerHTML = `
    <div class="site-footer-inner">
      <div class="site-footer-brand">
        <a href="./index.html#home" aria-label="WOOP, trang chủ">
          <img src="./assets/woop-mark.svg" width="42" height="42" alt="">
          <span class="site-footer-name">WOOP.</span>
        </a>
        <p>Khám phá nhạc Việt qua các bản nghe thử, album và danh sách phát.</p>
      </div>
      <nav class="site-footer-nav" aria-label="Điều hướng chân trang">
        <div>
          <h2>Khám phá</h2>
          <ul>
            <li><a href="./index.html#discover">Khám phá bài hát</a></li>
            <li><a href="./index.html#explore">Woop tuyển chọn</a></li>
            <li><a href="./index.html#charts">Bảng xếp hạng</a></li>
          </ul>
        </div>
        <div>
          <h2>Bộ sưu tập</h2>
          <ul>
            <li><a href="./albums.html">Album</a></li>
            <li><a href="./index.html#library">Thư viện</a></li>
            <li><a href="./index.html#playlists">Danh sách phát</a></li>
          </ul>
        </div>
      </nav>
    </div>
    <p class="site-footer-note">Bản nghe thử được cung cấp qua Apple Music.</p>`;
}
