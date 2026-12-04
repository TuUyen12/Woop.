export function createGuestLibraryImporter({ account, playlists, guestFavorites }) {
  return async () => {
    const owner = account.user?.id;
    if (!owner || account.status !== 'ready') throw new Error('Hãy đăng nhập và đồng bộ trước khi sao chép.');
    const guest = playlists.guestSnapshot();
    const current = account.library;
    const edits = [];
    for (const id of guestFavorites) if (!current.favorites.includes(id)) edits.push({ kind: 'favorite', id, remove: false });
    for (const playlist of guest.own) if (!current.own.some((item) => item.id === playlist.id)) edits.push({ kind: 'playlist', id: playlist.id, remove: false, playlist });
    for (const kind of ['saved', 'liked']) {
      for (const id of guest[kind]) if (!current[kind].includes(id)) edits.push({ kind, id, remove: false });
    }
    if (!edits.length) throw new Error('Không có mục mới trên thiết bị để sao chép.');
    for (let offset = 0; offset < edits.length; offset += 30) {
      if (account.user?.id !== owner) throw new Error('Tài khoản đã thay đổi. Quá trình sao chép đã dừng.');
      await account.change(edits.slice(offset, offset + 30));
    }
  };
}
