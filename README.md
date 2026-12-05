# math_class:network

<p align="center">
  <img src="public/app-icon.svg" alt="math_class:network app icon" width="112" />
</p>

<p align="center">
  <strong>A cinematic home for movies and series.</strong><br />
  Browse, find something to watch, and pick up where you left off.
</p>

<p align="center">
  <a href="https://vercel.com/new/clone?repository-url=https://github.com/NOTAM-bobk/math_class-streaming">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Installable-PWA-5a0fc8?logo=pwa&logoColor=white" alt="Installable PWA" />
</p>

---

## Overview

**math_class:network** is a responsive movie and TV discovery and streaming interface, built as part of the math_class network. Explore popular titles and genres, search the catalog, and open a title in the built-in player.

## Features

- Browse movies and series, including trending, new releases, and genre shelves
- Search titles and open shareable title pages
- Watchlist, recently watched history, and playback progress saved in your browser
- TV season and episode selection
- Multiple third-party player options, with source switching and automatic fallback
- Player settings for autoplay, playback resume, and reduced motion
- Installable progressive web app with an offline fallback page
- Responsive dark interface, keyboard support, and fullscreen playback

## Built with

| Area | Technology |
| --- | --- |
| UI | React 19 |
| Build tooling | Vite 8 |
| Language | JavaScript (ES modules) |
| Hosting | Vercel (configured for Vite, rewrites, and API routes) |
| Catalog metadata | Cinemeta API |
| Artwork | Metahub image service and catalog artwork |
| Install/offline support | Web app manifest and service worker |

## Run locally

Requires Node.js 22.

```bash
npm install
npm run dev
```

Create a production build with `npm run build`; preview it locally with `npm run preview`.

## Deploy

Click **Deploy with Vercel** above to create a deployment from this repository. Vercel uses the included `vercel.json` configuration to build the Vite app, serve its output, and route application/API requests.

## Sources & credits

- **Catalog metadata:** [Cinemeta](https://v3-cinemeta.strem.io/)
- **Title artwork:** [Metahub](https://images.metahub.space/) and catalog-provided artwork
- **Playback:** third-party embed providers selectable in the player, including VidFast, CineSrc, VidNest, VidSrc, VidSrc.cc, 2Embed, AutoEmbed, SmashyStream, Nxsha, VidLink, and VidKing
- **Typography:** [Geist](https://fonts.google.com/specimen/Geist) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), served by Google Fonts
- **Analytics and advertising:** Umami, Adcash, Bidvertiser, and the proxied 4xfreedom, dcengg, aarems and bancadeltempoidea zones are present in the app
- **Project and app icon:** [NOTAM-bobk/math_class-streaming](https://github.com/NOTAM-bobk/math_class-streaming)

The app does not host video files. Metadata, artwork, analytics, advertising, and playback are provided by external services and are subject to their own availability and terms. Make sure your use of any third-party content and services complies with applicable rights and laws.

---

<p align="center">
  Part of the <a href="https://mathclass.uk">math_class network</a> · Built with care.
</p>
