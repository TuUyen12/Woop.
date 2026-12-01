# WOOP

Website khám phá âm nhạc.

A static music discovery website built with HTML, CSS, and native JavaScript modules.

## Requirements

Node.js 22 or newer and npm. No third-party packages are required.

## Development

Run `npm run dev` and open http://127.0.0.1:5173. Refresh the browser after editing source files. Set the `PORT` environment variable to use another port.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve source files from `src/` locally. |
| `npm run check` | Check JavaScript syntax. |
| `npm run build` | Recreate `dist/` from source. |
| `npm run preview` | Serve the built website from `dist/` locally. |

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

The Album menu opens a CD shelf inspired by
[Discography](https://dmtrbrl.github.io/discography/). Choose a case with the
buttons, thumbnails, arrow keys or a horizontal swipe; open it, turn it over,
read its booklet or play the tracks on the CD player. The booklet is a WOOP
reading view built from the album metadata and tracklist.

Album previews share the site's player, queue, favorites, search and playlists.
The chart and trending sections retain their original catalog. Artwork and
metadata are stored locally; only preview audio requires a connection to Apple.
The homepage shows four featured albums. Its **Xem thêm** button opens
`albums.html`, with ten albums, artist and text filters, sorting, and the same CD
viewer and preview playback. The album page shares stored favorites with the
homepage. Refresh the collection with `node scripts/update-albums.mjs`.

The shelf stays pinned while page scrolling moves through the albums, then
releases after the last one. Scrolling upward reverses the collection. Opening a
case temporarily releases the shelf so the tracklist stays directly underneath.
Short screens use the normal layout when the controls cannot fit in the viewport.
Run `node scripts/check-album-scroll.mjs` to check the scrolling lifecycle.
Run `node scripts/check-album-collection.mjs` to check the collection, local
page links and album viewer playback integration.

## Project structure

```text
woop-site/
  src/
    index.html
    main.js
    pages/home/
      home.js
      home.css
      trending.css
      components/
        discovery.js
        library.js
        search.js
        trending.js
    data/
      songs.js
      trending-songs.js
      trending-source.json
    utils/
      dom.js
      format-time.js
    theme/
      theme-init.js
      theme.js
    styles/
      base.css
      themes.css
    assets/images/
  scripts/
    build.mjs
    serve.mjs
    check.mjs
  .github/workflows/pages.yml # Automatic public GitHub Pages deployment
  woop/hosting.json      # Original configuration retained for reference
  dist/                 # Generated deployment files
  package.json
  README.md
```

Edit application code only in `src/`. Keep catalog data in `src/data/`, shared utilities in `src/utils/`, and project tooling in the root `scripts/` directory. Asset URLs in CSS are relative to the stylesheet.

## Build and hosting

Run `npm run check` and `npm run build` before deploying. The build preserves the source directory layout, requires no bundler, and produces a static `dist/` directory. Serve the site over HTTP because its JavaScript uses ES modules.

Public hosting uses GitHub Pages. In the repository's **Settings → Pages**, the
publishing source is **GitHub Actions**. `.github/workflows/pages.yml` checks and
builds the site on every push to `main`, then publishes only `dist/`. It can also
be run manually from the Actions tab. Visitors do not need to sign in.

All local asset and page links are relative, so the site also works under the
repository's `/Woop./` path. The original `woop/hosting.json` is retained for
reference and is not used by this deployment.

`dist/` is generated and excluded from version control. Build it from `src/` before deployment; commit source files and project tooling instead of generated output.

Favorites are stored in browser local storage. Audio streams and fonts require access to their existing external providers.

### Vercel

Import `TuUyen12/Woop.` into a Vercel account with the repository root as the
project root. `vercel.json` selects the Other framework preset, runs
`npm run build`, and publishes `dist/`. No environment variables or third-party
packages are required. The public Vercel URL is assigned after deployment.

## Appearance

### Phone layout

Phones use a compact glass header with an expandable navigation menu. Trending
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
The header uses liquid glass with blur, highlighted edges, layered
shadows and bright text; narrow screens keep its navigation in one horizontally
scrollable row. The hero fills the viewport. Both artwork and YouTube video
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

Home starts in light mode for a first-time visitor. Click the purple planet button in the top-right corner to switch between light and dark. The choice is saved under `woop-theme` in browser local storage and restored before styles load. Both modes remain switchable when local storage is restricted.

Light mode uses `src/styles/themes.css`; the original `dreamscape-light.png` artwork remains available for other existing decorative surfaces. The audio dock stays hidden until listening starts, then remains available while scrolling.

### Light artwork

The light background was edited with the built-in ImageGen tool using the supplied reference image. The final project asset is `src/assets/images/dreamscape-light.png`.

Final prompt:

> Edit the supplied reference image into a clean website hero BACKGROUND ONLY. Preserve the original image's wide 1672:941 composition and every aspect of the surreal peach-orange and lavender scenery exactly: warm ivory paper textured sky, lavender planet near x=920 y=220, peach stone arch on right, tilted black vinyl record with orange center at right-center, flowing translucent lavender ribbon, orange clouds, lavender mountains and reflective water at bottom. Remove ALL overlaid website UI and ALL text: the WOOP logo upper left, DISCOVER EXPLORE LIBRARY navigation at top, search icon and small circular profile avatar upper right, the 01 / THE DAILY EDIT label and horizontal rule, the huge SOUND LIKE YOU. headline on left, the two-line subtitle, black LISTEN NOW button and its white play icon, right-side vertical 01 02 03 04 pagination and line, lower-left arrow and SCROLL TO EXPLORE text. Seamlessly reconstruct the scenery/ivory background behind all removed elements. Keep the large left side mostly open ivory/peach sky for live HTML text. No lettering, no logos, no icons, no buttons, no UI, no watermark. This is an edit of the supplied image, not a redesign; maintain the original objects, lighting, material, color, placement, and framing.

## Home page organization

`src/index.html` is the static document served at `/`. `src/main.js` initializes shared appearance controls and the Home page. Home-specific styles and orchestration live in `src/pages/home/`. Its components render discovery cards, the favorites library, and search results, receiving the shared catalog and playback callback explicitly. Playback state stays inside `initHome()` rather than module globals. Shared data, utilities, and theme behavior live outside the page.

## Trending artwork and playback

The Home recommendations carousel follows the supplied video: an oval center cover and smaller side covers. Duplicate runs make the idle loop continuous; each automatic slide lasts 1.1 seconds. Selecting a side cover centers it; selecting the center cover plays or pauses its track through the existing player. The carousel uses six real songs from the Apple Music Vietnam Top Songs snapshot checked on 30 November 2026. Discovery, search, favorites and the player share the real-song catalog. Discovery filters by artist.

### Chart artwork and previews

Official chart metadata, original artwork URLs, song links, and genuine audio preview URLs are preserved in `src/data/trending-source.json`. The UI data is in `src/data/trending-songs.js`; the six 600 × 600 cover images are stored locally under `src/assets/images/trending/`.

Source: https://rss.marketingtools.apple.com/api/v2/vn/music/most-played/10/songs.json

The section shows its source and snapshot date; it does not claim to update automatically. The player labels these recordings as previews and uses the matching Apple preview URL. Full-track listening links open the corresponding official Apple Music page. Favorites use stable song IDs; previously saved chart favorites are migrated from the legacy catalog indices. Demo favorites are discarded because those tracks are no longer included.

## Daily listening curves

The ranking list defaults to the last 7 calendar days in Asia/Ho_Chi_Minh; Month shows 30 days. Each sparkline is independently scaled and displays only a smooth line, with missing dates left as gaps. Source chart ranks are independent of the selected listening-history period.

Real observations load from `src/data/listening-history.json`. Its `tracks` array contains genuine daily Spotify Vietnam chart stream observations from public Kworb history pages, with per-track source URLs and Spotify IDs. Each entry has `songId` matching the catalog and `daily` entries with an ISO `date` and nonnegative numeric `listens`. Optional root fields `source` and `updatedAt` record provenance. No historical counts are synthesized from chart ranks.

### Listening history source

The snapshot contains 31 reported daily observations per song, through 28 November 2026, obtained from public Kworb Spotify history pages. These are Spotify Vietnam chart-eligible streams, distinct from the Apple Music ranks shown on the left. Dates follow the source UTC reporting calendar. Missing or not-yet-published dates remain blank; no counts are estimated. Source and latest reporting date appear below the charts.

Run `pwsh -File scripts/update-listening-history.ps1` to refresh the saved snapshot, then `npm run build`. This is an explicit manual refresh; browser visits do not scrape either service.

The compact listening charts use a green line and pill period controls inspired by Spotify for Artists. Hovering a date position shows the actual daily stream count (or a missing-data message); keyboard focus shows the latest reported observation. The line remains unfilled with no axes or bars. Reference: https://support.spotify.com/id-en/artists/article/understanding-your-listener-and-follower-stats/

## Random discovery deck

The Discover navigation item opens a stack of up to six square cover cards. Start shuffles the deck, reveals a random song, and plays its official preview. Consecutive selections avoid repeating the same song. The button is disabled during shuffling; reduced-motion users get an immediate reveal. If delayed playback is blocked, the revealed cover remains a direct retry button. Artist browsing stays under the existing Explore section.

The cards settle directly into the selected order, keeping the winning cover's
existing image and node through the end of the animation. All cards finish
together, including when reduced motion cancels a shuffle. Run
`node scripts/check-random-discovery.mjs` to check result continuity, matching
playback, repeated clicks, cancellation and different catalog sizes.

## Playlists

The Playlists section has Your playlists and Discover tabs. Personal playlists are private to the current browser; users can create, edit, delete and play an ordered selection of catalog previews. The player next/previous/ended controls respect the selected playlist queue. Public discovery is a curated catalog of six Spotify playlists verified via public Spotify pages and oEmbed on 30 November 2026, including community curators. Only entries explicitly marked public are shown; there is no arbitrary URL importer or access to private Spotify playlists.

Saving or liking a Spotify playlist stores a reference in WOOP, without editing the Spotify account or copying its tracks. The detail dialog loads the official Spotify embed only when opened and removes it on close. Playlist privacy and playback availability remain controlled by Spotify. The catalog is a verified snapshot, not a global Spotify search API. Metadata is in `src/data/public-playlists.js`, artwork in `src/assets/images/playlists/`, and private collection state in browser storage under `woop-playlists-v1`.
