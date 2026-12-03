export function albumLink(id) {
  return `./albums.html?${new URLSearchParams({ album: id })}`;
}

export function playlistLink(key) {
  return `./index.html?${new URLSearchParams({ playlist: key })}#playlists`;
}
