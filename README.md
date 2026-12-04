# WOOP

Website khám phá âm nhạc.

A music discovery website built with HTML, CSS, and native JavaScript modules,
with an optional Node.js account API backed by SQLite locally and Turso on Vercel.

Live website with accounts: [woop-music.vercel.app](https://woop-music.vercel.app).
Old [GitHub Pages links](https://tuuyen12.github.io/Woop./) redirect to the full
Vercel website, including working account registration and login.

## Requirements

Node.js 22.13 or newer (below 25) and npm. Run `npm ci` to install the official
Google authentication library used by the account server.

## Development

Run `npm run dev` and open http://127.0.0.1:5173. Refresh the browser after editing source files. Set the `PORT` environment variable to use another port. This runs the account server with local SQLite by default. Its data is stored in the ignored `.woop/` directory.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve `src/` and the account API locally. |
| `npm run check` | Check syntax, local assets/imports, page anchors and all regression checks. |
| `npm run test:accounts` | Test the real account API with a temporary SQLite database. |
| `npm run test:vercel` | Test the Vercel handler, shared sessions, request parsing and rate limits. |
| `npm run test:google` | Test Google OAuth callbacks, browser state, identity validation and library persistence. |
| `npm run build` | Recreate `dist/` from source. |
| `npm run build:pages` | Build GitHub Pages redirects to the Vercel website. |
| `npm run preview` | Serve the built website from `dist/` locally. |
| `npm start` | Serve `dist/` and the account API. |

## Google sign-in

Create a Web application OAuth client in Google Auth Platform for WOOP. Add
`https://woop-music.vercel.app/api/google-callback` as an authorized redirect URI.
Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as server-only Vercel Production
environment variables, then redeploy. For local testing, create a separate client
with `http://127.0.0.1:5173/api/google-callback` and pass these variables to Node.
The current UI deliberately shows a disabled Google button labeled “Sắp ra mắt”.
OAuth activation is deferred; after configuring the client, reconnect the button
to `/api/google-start?next=...` using a validated local return destination.

The server uses the authorization-code flow with PKCE, a browser-bound state
cookie, a ten-minute, single-use database state, and verified ID tokens (audience,
issuer, expiry, nonce and verified email). Only the `openid email profile` scopes
are requested. Google access/refresh tokens are not stored. Google users get the
same HTTP-only WOOP session and private library as password users. The stable
Google subject identifies the account; matching names or emails never merge
accounts. Signing in with Google for the first time creates a separate account.
In Google Cloud testing mode, add test users or publish the OAuth app before
inviting other listeners. No Google secret belongs in source or browser code.

## Scroll motion

`src/pages/home/scroll-motion.js` and its stylesheet add native-scroll parallax,
staggered content reveals, and SVG paper seams inspired by
[PaperDrops](https://tympanus.net/Demos/PaperDrops/). The seams respond to scroll
position and speed, with a smaller effect on phones. No external animation
packages are required. Reduced-motion preferences disable these effects and
smooth anchor scrolling. Playback, carousel and shuffle controls keep their own
animations.

## Trending carousel

Page scrolling pins Trending and moves through one finite run of its songs;
the page continues below the section after the final song. When scrolling stops
for 2.4 seconds, the carousel advances automatically in an infinite loop without
moving the page. Scrolling again resumes from the song on screen. Arrow buttons,
horizontal swipes and keyboard navigation remain available. The pause button,
keyboard focus and reduced-motion preference can stop automatic movement.
Run `node scripts/check-trending.mjs` to check scrolling, idle loops, transitions
between modes, preview playback and navigation back to the top.

## Album collection

The homepage album section opens a CD shelf inspired by
[Discography](https://dmtrbrl.github.io/discography/). Choose a case with the
side arrows, thumbnails or arrow keys; open it, turn it over,
read its booklet or play the tracks on the CD player. The booklet is a WOOP
reading view built from the album metadata and tracklist.

Album previews share the site's player, queue, favorites, search and playlists.
The chart and trending sections retain their original catalog. Artwork and
metadata are stored locally; only preview audio requires a connection to Apple.
The homepage shows four featured albums. Its **Xem thêm** button opens
`albums.html`, with ten albums, artist and text filters, sorting, and the same CD
viewer and preview playback. The album page shares stored favorites with the
homepage. Refresh the collection with `node scripts/update-albums.mjs`.

Opening **Xem thêm** swaps the page content in the current tab while retaining
the same audio element and playback queue. Both URLs can also be opened directly.
Back and Forward restore the previous scroll position in the current tab, and
Ctrl/Cmd-clicks keep their normal new-tab behavior.

Use **Hàng đợi phát** in the player to see upcoming previews, change their
order, remove tracks, or set shuffle and repeat. Search results can queue a song
next or at the end. Album track lists also let you add to the queue. If a
preview fails, the player offers a retry and links to the full track on Apple Music.

The homepage shelf automatically advances every five seconds in an infinite
loop, with neighbouring artwork copies keeping the last-to-first slide smooth.
Ordinary page scrolling reaches the content below; neither scrolling nor dragging
selects albums. Arrow buttons sit on the two edges, vertically centered on the
covers. Hover or keyboard focus reveals a glass **Mở hộp** pill; touching or
clicking any visible cover selects and opens it. The compact shelf brings the
title, controls and thumbnails directly beneath the artwork.

Autoplay pauses during hover, keyboard focus, open cases, booklet reading,
offscreen sections and hidden tabs. Its pause button sits beside **Xem thêm**;
reduced motion disables automatic movement. The collection-page dialog uses
manual browsing. No automatic action starts audio.
Run `node scripts/check-album-autoplay.mjs` to check the autoplay lifecycle.
Run `node scripts/check-album-collection.mjs` to check the collection, local
page links and album viewer playback integration.

## Project structure

```text
woop-site/
  src/
    index.html                  # Home
    albums.html                 # Album collection
    main.js                     # Home entry point
    components/                 # Shared header and catalog search
    pages/
      home/                     # Home orchestration, styles and components
      albums/                   # Collection entry point and styles
    data/                       # Song/album catalogs and source snapshots
    utils/                      # Favorites, playlists, formatting and charts
    theme/theme-init.js         # Initial saved appearance
    styles/                     # Shared tokens, header, search, themes and mobile
    assets/images/              # Referenced album, song and playlist artwork
  scripts/                      # Build, dev server, checks and snapshot refreshes
  .github/workflows/pages.yml   # GitHub Pages deployment
  vercel.json                   # Vercel build configuration
  dist/                         # Generated, ignored deployment output
  package.json
  README.md
```

Edit application code only in `src/`. Keep catalog data in `src/data/`, shared utilities in `src/utils/`, and project tooling in the root `scripts/` directory. Asset URLs in CSS are relative to the stylesheet.

## Build and hosting

Run `npm run check` and `npm run build` before deploying. The build preserves the source directory layout, requires no bundler, and produces a static `dist/` directory. Serve the site over HTTP because its JavaScript uses ES modules.

The full public website runs on Vercel. GitHub Pages keeps old links working.
In the repository's **Settings → Pages**, the publishing source is **GitHub
Actions**. `.github/workflows/pages.yml` checks the site and runs
`npm run build:pages` on every push to `main`, then publishes `dist/`. It can also
be run manually from the Actions tab. Visitors do not need to sign in.

All local asset and page links are relative, so the site also works under the
repository's `/Woop./` path.

`dist/` is generated and excluded from version control. Build it from `src/` before deployment; commit source files and project tooling instead of generated output.

GitHub Pages does not run the account API. Its build replaces the home, album
and login entry points with redirects to the Vercel website. Existing page,
album, registration and section context is preserved; legacy `/Woop./` return
paths are translated to the Vercel routes. Audio streams and fonts require
access to their existing external providers.

### Accounts on Vercel and Turso

The account server uses a username, a password of at least 12 characters, and
an HTTP-only session cookie. Favorites, personal playlists, and Spotify save/like
references sync with the account. Listening history stays in the browser under
the active account. The account panel can copy an existing guest library into the
account without deleting the guest copy.

1. Create a **separate** Turso database for Woop in your Free organization. Copy
   its database URL and create a database-scoped token with write access.
2. Import `TuUyen12/Woop.` into Vercel. Select **Other** as the framework and
   the repository root (the directory containing `package.json`) as the Root
   Directory. `vercel.json` runs `npm run build`, serves `dist/`, and exposes
   `api/[route].js` as a Node.js Vercel Function. There is no separate web service
   or start command to configure.
3. In **Project Settings → Environment Variables**, set `TURSO_DATABASE_URL`
   and `TURSO_AUTH_TOKEN` for Production. Add them for Preview only if you want
   preview builds to use that database too; use a separate database for testing.
   Keep these values on the server, outside `src/`, `dist/` and Git.
4. For a custom domain, set `WOOP_ORIGIN` to the exact public HTTPS origin,
   for example `https://music.example.com`, in the Production environment.
   Otherwise, the API uses Vercel's production URL or the current preview URL.
   Do not set a production-only origin for Preview builds. Redeploy after
   changing environment variables. `.env.example` documents the variable names.
5. Open `/api/health` on the Vercel site and confirm `{"ok":true}`. Use the
   header's **Đăng nhập** link to open `login.html`; choose **Đăng ký** to create
   an account, then test signing
   out and signing back in. Registering signs in immediately. Duplicate usernames,
   incorrect credentials and mismatched password confirmation have explicit errors.

The API creates its `woop_` tables on first use and preserves existing account
tables. Passwords are salted and hashed with scrypt; session tokens are stored
only as hashes and sent in Secure, HttpOnly, SameSite cookies. Login and registration
rate limits use database counters shared across function instances. API requests
use the website's own origin; no third-party cookies or cross-origin login is needed.
`login.html` is a separate account page with login, registration, password
visibility, confirmation, library synchronization and sign-out. Header links on
Home and Albums preserve the current local page in `next`; successful login or
registration returns there. External destinations and links back to the account
page are rejected. Signed-in visitors can open **Tài khoản** to manage their
library. The account page follows the saved light/dark appearance and adapts to
phones; no account popup is mounted on the music pages.

The account page takes layout cues from Dstudio's
[Login UI](https://dribbble.com/shots/22595098-Login-UI): a white rounded canvas,
centered serif title with a pale yellow oval, pill-shaped fields, a black submit
button and a lilac accent. The adjacent links open WOOP's actual discovery,
album and playlist pages. The layout stacks on phones and follows the saved theme.

GitHub Pages redirects to the Vercel website because it cannot run this account
API. The normal `npm run build` still produces the full application for Vercel;
only `npm run build:pages` replaces the entry points with redirects. Existing
guest storage on either origin is not deleted by this change.
No Render account, Render configuration, or third-party npm package is
required. Without the Turso variables, Vercel still serves the music website and
the account API reports that accounts are temporarily unavailable.

For local account development, run `npm run dev`; no environment variables are
needed and `.woop/library.sqlite` stores the data. To use a local `.env` file,
copy `.env.example`, fill in the values, and run
`node --env-file=.env server/start.mjs src`. Environment variables are not copied
into the static build.

## Appearance

### Phone layout

Phones use a compact glass header with the logo, sign-in button and theme toggle above the navigation links. Trending
and album galleries keep their swipe and button controls without pinning the
page or adding extra vertical scrolling; desktop scroll galleries remain active.
The phone player shows the track name, previous/play/next controls, and a seek
slider, with space reserved for the device's bottom safe area. Short screens
prioritize the full song title and album information over the decorative deck.
Search results scroll inside the overlay, which follows the visible viewport
when the keyboard opens. The same player and touch sizing apply to `albums.html`.

### Welcome turntable

Opening the homepage shows a brief, silent WOOP turntable introduction inspired
by [Vinyl GL](https://vinyl-gl.vercel.app/). A locally drawn SVG record player
uses a tilted metal deck, rotating vinyl and moving tonearm. It needs no WebGL
library, model, image download or audio, and Home loads underneath immediately.
The fade ends around 1.57 seconds, with a hard cleanup at 1.65 seconds; clicking,
scrolling, touching or pressing a key skips it immediately. Deep links and browser
Back/Forward restoration bypass it. Reduced motion shows a short static version.

Styles live in `src/pages/home/welcome-intro.css`; the small independent module
`components/welcome-intro.js` dismisses it even if the main app fails. CSS also
hides it after its budget if that module cannot load. Run
`node scripts/check-welcome-intro.mjs` to check the timing and dismissal behavior.

### Heading typography

Headings on the homepage and album collection use Bricolage Grotesque, including
upright emphasis text and album/booklet titles. The shared rules live in
`src/styles/typography.css`; the Google Fonts request includes variable optical
sizes and weights 600–800. Body copy keeps its existing font.

The Discover heading follows the supplied reference: two large, tightly spaced
lines, a smaller warm accent line with an upward-right arrow, and an eight-point
sparkle. Text sits on the left of the artwork deck on desktop and above it on
phones. Container-based type sizing keeps the explicit line breaks proportional
to the available text column in both themes.

### Song visuals in the home hero

The home page opens directly on song artwork and its card stack. Before any
listening starts, it silently cycles through chart artwork every eight seconds;
the arrow browses images only. No audio source or YouTube player is loaded by
this landing rotation. **Khám phá bài hát** scrolls to the players below without
starting sound. The audio dock stays hidden until the visitor explicitly starts
a song from those sections.

Selecting a song below switches the hero to that recording's artwork and,
when available, a muted 25-second loop from its official MV, live stage or
visualizer. Audio stays with the existing preview player. Pause/resume and track
changes update the hero from every home playback entry point. Video pauses when
the hero is offscreen or the tab is hidden; reduced-motion users see static art.

`src/data/song-visuals.js` maps stable song IDs to YouTube upload IDs and segment
`start` / `end` times in seconds. Each upload is linked in the hero. The catalog
includes [OSAD](https://www.youtube.com/watch?v=hGu7BVQy5G0),
[Hngle](https://www.youtube.com/watch?v=gJAbDSse5WM),
[LAVIEM](https://www.youtube.com/watch?v=MTcVlpCNnvA),
[GREY D](https://www.youtube.com/watch?v=SIxXaXF09oI),
[CONGB](https://www.youtube.com/watch?v=YOf8sYFax-g), and
[Dangrangto](https://www.youtube.com/watch?v=QxXYWMIQAcQ).
YouTube's official iframe API loads only when a mapped song is playing and the
hero is visible. Blocked, unavailable or slow embeds fall back to local artwork
without interrupting audio. The loop is decorative, not synchronized to the
audio preview's lyrics.

Unmapped tracks, including album tracks, use their existing local artwork.
An optional `images` array on a visual entry supplies additional song photos;
these crossfade every six seconds and repeat while playing. Video and slideshow
behavior live in `src/pages/home/components/hero-visual.js`, with separate
responsive styles in `hero-visual.css`.
The shared header uses glass with blur and theme-aware text. The hero fills the viewport. Both artwork and YouTube video
cover that entire area in their original aspect ratios, cropping their edges as
needed, with the header and song details overlaid. A subtle gradient keeps text
readable over either type of background. Song title, artist, album position and
controls stay above the audio dock, whose actual height is measured on resize.
The listening banner takes its presentation cues from
[VieON](https://vieon.vn/) and [iQIYI](https://www.iq.com/): a full-bleed visual,
directional dark gradients, a large left-aligned song title, compact metadata
and a prominent playback button. A stack of up to five square artwork cards,
styled like the Discover deck, follows the actual playback queue: chart rank,
playlist order or album track order. The current song stays on top. Every track
change dismisses the old top card to alternating sides (right first, then left)
and reveals the new card underneath. Flights last 1.1 seconds, stay opaque until
their final portion, and clean up on animation completion. Rapid skips let
existing flights finish without cutting them short; reduced-motion users get an
immediate update. Hovering the stack reveals a right-arrow button that advances
within the same queue. Keyboard focus also reveals it, and touch devices show it
continuously. The heading, count and text next button are removed. Individual
track artwork is used when supplied, otherwise album
tracks use their album cover with their own song title. Phones use a smaller
stack to keep the title and controls in the viewport. The former “Sound like you”
introduction is removed. Silent rotation pauses offscreen or in hidden tabs and
never resumes automatically after actual listening starts, even if audio pauses.
Album context comes from
`albumTitle`, `albumTrackIndex` and `albumTrackCount` on each catalog track;
the album refresh script preserves these fields.
Run `node scripts/check-hero-visual.mjs` to check playback lifecycle, short loops,
stale callbacks, image cycling and fallback behavior with a fake YouTube API.

Home starts in light mode for a first-time visitor. The sun/moon button switches themes and the `woop-theme` preference is restored before styles load.

Light mode uses `src/styles/themes.css`. The audio dock stays hidden until listening starts, then remains available while scrolling.

## Home page organization

`src/index.html` is the static document served at `/`. Both HTML pages use
`src/main.js` to initialize the header, search and shared player. The navigation
module swaps the page content while the player stays mounted. Home-specific
styles and orchestration live in `src/pages/home/`.

## Trending artwork and playback

The Home recommendations carousel follows the supplied video: an oval center cover and smaller side covers. Duplicate runs make the idle loop continuous; each automatic slide lasts 1.1 seconds. Selecting a side cover centers it; selecting the center cover plays or pauses its track through the existing player. The carousel uses six real songs from the Apple Music Vietnam Top Songs snapshot checked on 30 November 2026. Search, favorites and discovery use the catalog of chart and album previews.

### Chart artwork and previews

Official chart metadata, original artwork URLs, song links, and genuine audio preview URLs are preserved in `src/data/trending-source.json`. The UI data is in `src/data/trending-songs.js`, with local artwork under `src/assets/images/trending/`. “Như Một Người Rưng” displays the supplied landscape MV artwork.

Source: https://rss.marketingtools.apple.com/api/v2/vn/music/most-played/10/songs.json

The section shows its source and snapshot date; it does not claim to update automatically. The player labels these recordings as previews and uses the matching Apple preview URL. Full-track listening links open the corresponding official Apple Music page. Favorites use stable song IDs; previously saved chart favorites are migrated from the legacy catalog indices. Demo favorites are discarded because those tracks are no longer included.

## Daily listening curves

The ranking list displays a rolling 30-day listening window in Asia/Ho_Chi_Minh. Each sparkline is independently scaled and displays only a smooth line, with missing dates left as gaps. Source chart ranks are independent of the listening history.

Real observations load from `src/data/listening-history.json`. Its `tracks` array contains genuine daily Spotify Vietnam chart stream observations from public Kworb history pages, with per-track source URLs and Spotify IDs. Each entry has `songId` matching the catalog and `daily` entries with an ISO `date` and nonnegative numeric `listens`. Optional root fields `source` and `updatedAt` record provenance. No historical counts are synthesized from chart ranks.

### Listening history source

The snapshot contains 31 reported daily observations per song, through 28 November 2026, obtained from public Kworb Spotify history pages. These are Spotify Vietnam chart-eligible streams, distinct from the Apple Music ranks shown on the left. Dates follow the source UTC reporting calendar. Missing or not-yet-published dates remain blank; no counts are estimated. Source and latest reporting date appear below the charts.

Run `pwsh -File scripts/update-listening-history.ps1` to refresh the saved snapshot, then `npm run build`. This is an explicit manual refresh; browser visits do not scrape either service.

The compact listening charts use a green line inspired by Spotify for Artists. Hovering a date position shows the actual daily stream count (or a missing-data message); keyboard focus shows the latest reported observation. The line remains unfilled with no axes or bars. Reference: https://support.spotify.com/id-en/artists/article/understanding-your-listener-and-follower-stats/

## Random discovery deck

The Discover section contains a stack of up to six square cover cards. Start shuffles the deck, reveals a random song, and plays its official preview. Choose a mood or genre to filter the cards and keep the playback queue in that group. Consecutive selections avoid repeating the same song when the group has alternatives. Reduced motion gives an immediate reveal. If delayed playback is blocked, the revealed cover remains a direct retry button.

The cards settle directly into the selected order, keeping the winning cover's
existing image and node through the end of the animation. All cards finish
together, including when reduced motion cancels a shuffle. Run
`node scripts/check-random-discovery.mjs` to check result continuity, matching
playback, repeated clicks, cancellation and different catalog sizes.

## WOOP picks and related music

`src/data/editorial.js` holds the mood selections, three WOOP mixes, and notes
on the albums and artists. The original chart order and catalog are retained.
Recommendations use favorite and recent songs to match an artist, genre, or
editorial mood. They explain the match and skip tracks already present in those
lists. The inputs are stored on the current browser.

Artist results in search open a profile with albums and playable previews from
the catalog. The album viewer shows the credited artist, release year, genre,
and why WOOP selected each album. The Apple Music link opens the official release.

## Playlists

The Playlists section has Your playlists and Discover tabs. Personal playlists are private to the current browser; users can create, edit, delete and play an ordered selection of catalog previews. The player next/previous/ended controls respect the selected playlist queue. Public discovery is a curated catalog of six Spotify playlists verified via public Spotify pages and oEmbed on 30 November 2026, including community curators. Only entries explicitly marked public are shown; there is no arbitrary URL importer or access to private Spotify playlists.

Saving or liking a Spotify playlist stores a reference in WOOP, without editing the Spotify account or copying its tracks. The detail dialog loads the official Spotify embed only when opened and removes it on close. Playlist privacy and playback availability remain controlled by Spotify. The catalog is a verified snapshot, not a global Spotify search API. Metadata is in `src/data/public-playlists.js`, artwork in `src/assets/images/playlists/`, and private collection state in browser storage under `woop-playlists-v1`.

## Shared navigation and cleanup

The four filter/sort dropdowns share `src/styles/dropdowns.css`: cream surfaces,
rose hover/focus states and a checked selection in WOOP's accent color. Browsers
supporting customizable native selects also get the styled popup, right-aligned
checkmark and scrollable groups; other browsers retain their native picker.
Labels, keyboard controls, change events and mobile touch selection stay native.
Text fields and playlist descriptions share `src/styles/textboxes.css`, with the
same seven-pixel corners and rose focus/error states on white backgrounds in both
themes. Text, placeholders and autofill remain dark for contrast; phone inputs
use 16px text. Playback sliders and track checkboxes keep their own styles.
`src/styles/light-surfaces.css` gives cards, dialogs, utility buttons and form
controls the navigation's raised, borderless treatment in the light theme.
Primary and selected fills, keyboard focus and validation outlines remain visible.

Both documents mount the same header from `src/components/site-header.js`.
The links lead to Trang chủ, Thịnh hành, Khám phá, Album and Thư viện.
The Tìm kiếm button follows Thư viện and opens the search dialog. Đăng nhập
opens the account panel, with registration and sign-in on the account server.
The fixed header hides after scrolling down, reappears when scrolling up or
moving a mouse to the top 28 pixels, and stays visible during hover or keyboard
interaction. Small scroll reversals are ignored; reduced motion removes the
slide transition. Styles live in `src/styles/site-header.css`.

At narrow widths, or when the full row no longer fits, navigation moves into a
hamburger disclosure. Opening focuses its first link; choosing a destination,
Escape, outside clicks and tabbing away close it. The open menu keeps the header
visible, scrolls within short viewports and restores the full row when space is
available. Search opened from the disclosure returns focus to the visible menu
button when closed.

The shared search dialog groups results into songs, artists, albums and playlists.
Vietnamese queries match with or without accents. Song results can play a preview
or add it to the queue. Album and playlist results open their details directly.
Recent queries appear when the search field is empty.

Thư viện shows recently played songs, opened albums and playlists, and favorite
tracks. Recent activity is kept in browser storage and can be cleared from the
library. A song is recorded when playback starts successfully.

`npm run check` runs all `scripts/check-*.mjs` checks after syntax validation.
The asset check traverses both HTML entry points, local module imports, CSS
URLs, runtime JSON and catalog artwork. It rejects missing paths, wrong filename
case, broken page anchors, duplicate IDs and unreferenced source files.
`src/data/trending-source.json` is explicitly retained as chart provenance.

The old mobile-menu/theme-toggle modules, duplicated page headers, unused hero
styles, two obsolete dreamscape backgrounds (4.30 MiB total) and unused
`woop/hosting.json` hosting reference have been removed. Current album, chart
and playlist artwork and the catalog refresh scripts remain in use.
