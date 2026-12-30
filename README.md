<div align="center">

<img src="icons/logo.jpg" width="112" alt="BODA MUSIC logo" />

# BODA MUSIC

**A sleek offline-first Arabic music player PWA: search, stream, download and play offline.**

[Live app](https://boda-music.vercel.app) · [Features](#features) · [Tech stack](#tech-stack) · [Screenshots](#screenshots) · [API layer](#the-api-layer-is-not-in-this-repository)

</div>

---

## About

BODA MUSIC is a browser music player made for Arabic catalogs. It searches several sources at once, starts streaming right away, and saves songs to the device so they keep playing with no connection. It installs as a real app on a phone or a desktop.

## Features

- **Search across Arabic catalogs.** One search box, results merged from several music sources with duplicate detection and relevance ranking.
- **Instant streaming.** Tap a song and it plays; the player moves to the next track on its own.
- **Offline downloads.** Save any track to the device with IndexedDB and play it again with no internet. Every signed-in account gets its own library.
- **Tabs that stay out of the way.** For You (trending, latest releases, top charts), Search, Downloads, and a full Now Playing view.
- **Installable PWA.** Web App Manifest plus a service worker app shell, so it opens like a native app and survives a dropped connection.
- **Real player controls.** Play all, shuffle, repeat, seek, volume, restart song, and a floating mini player you can keep on top.
- **OS level media controls.** Media Session API support, so lock screen and headphone buttons work.
- **Google sign-in.** Optional sign-in keeps a personal Downloads library; browsing works without it.
- **Arabic typography.** Cairo for Arabic titles and artists, Plus Jakarta Sans for interface text.

## Tech stack

| Layer | What it uses |
| --- | --- |
| UI | HTML5 and CSS3, no framework, no build step |
| Logic | JavaScript ES modules (`app.js`, `db.js`) |
| Offline storage | IndexedDB, one database per signed-in account |
| Offline shell | Service worker: network-first app shell with cache fallback |
| Install | Web App Manifest, standalone display, maskable icons |
| Media | HTML5 Audio, Media Session API |
| Sign-in | Google Identity Services |
| Hosting | Vercel: static assets plus serverless API routes |

## Project structure

```
.
├── index.html              app shell and all screens
├── app.js                  player, search, feed, auth, downloads (ES module)
├── db.js                   IndexedDB layer, one store per account
├── styles.css              full design system, light and dark surfaces
├── sw.js                   service worker: precache shell, offline fallback
├── manifest.webmanifest    PWA manifest
├── icons/                  app icons and logo
└── docs/screenshots/       screenshots used in this README
```

## The API layer is not in this repository

The deployed app talks to serverless functions under `/api` on Vercel. Those functions hold the catalog, the streaming proxy, artwork resolution and the Google session check. **They are not part of this repository.** This repo is the client only.

The frontend expects these endpoints:

| Endpoint | Used for |
| --- | --- |
| `GET /api/for-you` | home feed: trending, latest releases, top charts |
| `GET /api/search?q=` | catalog search |
| `GET /api/stream/:id` | audio stream for one track |
| `GET /api/artwork?url=` | artwork proxy |
| `GET /api/resolve-cover` | cover lookup for a track |
| `GET /api/auth/config` | Google client id and current session |
| `POST /api/auth/google` | verify a Google credential and open a session |
| `POST /api/auth/logout` | close the session |

Without those routes the interface loads but stays empty, and the sign-in gate never clears. This repository is a source mirror of the live app. Do not redeploy it as-is on top of the live site.

## Run it locally

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

You will see the shell, the splash and the sign-in screen. Songs need the `/api` routes above, either running next to it or proxied from the live deployment.

## Screenshots

| Home feed | For You |
| :---: | :---: |
| <img src="docs/screenshots/home.png" width="180" alt="Home feed with trending and latest releases" /> | <img src="docs/screenshots/foryou.png" width="180" alt="For You feed with picked songs" /> |

<p align="center">
  <img src="docs/screenshots/splash-tile.png" width="140" alt="Splash screen" />
</p>

## Author

Built by **Abdulrahman Mohamed** (Boda).

- Live app: https://boda-music.vercel.app
- GitHub: https://github.com/abdo2070

© 2026 Abdulrahman Mohamed. All rights reserved.
