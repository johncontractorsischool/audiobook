# МНЕ ПОВЕЗЛО ВОПЛОТИТЬ СВОИ МЕЧТЫ

Russian and English audiobook site for Leonid Vorontsov, based on the supplied desktop/mobile designs and chapter table. Russian is the default; choose English in the language menu or open `/?lang=en`.

## Run locally

Requires Node.js 20 or newer. No dependencies. The small build script prepares versioned application files before starting the local server.

```sh
npm run dev
```

Open `http://127.0.0.1:4173/`. Use an HTTP server rather than opening `index.html` directly: the browser fetches chapter content from JSON.

```sh
npm run check
```

## Deploy to an ordinary web host

Run `npm run build` before uploading. Set HTML responses to `Cache-Control: no-cache, max-age=0, must-revalidate`; the content-addressed files under `releases/` may be cached indefinitely. Keep previously published release folders so old open tabs can finish loading.

Upload the **contents of `dist/`** into the site's document root. Audiobook playback is a portable static site. The optional shared listener counter additionally needs the `/api/listeners` Node.js endpoint and a Redis database; without these, playback and preferences still work and the selectable counter reports that its total is unavailable. Keep the directory structure intact. Enable HTTPS, serve MP3s as `audio/mpeg`, and preserve HTTP byte-range requests for seeking. The included local server demonstrates the expected range behavior.

The `.openai/hosting.json` file identifies the registered private Sites review project. Publication requires approval to upload the recordings. This file is not required for another web host. Public release and a custom domain can be configured separately.

## Deploy to Vercel

Import this GitHub repository and leave **Root Directory** at the repository root. The included `vercel.json` selects the **Other** framework preset, skips installation, runs `node scripts/build.mjs`, and sets **Output Directory** to `dist`. Vercel then serves `dist/index.html` at `/`, with the audio and images at their existing paths.

Deploy the latest `main` commit after changing these settings. Serving the repository root without this output setting produces a 404 at `/`, even though `/dist/index.html` exists. No application rewrite or server function is needed.

The build copies JavaScript, CSS, and locale JSON into `dist/releases/<content-hash>/` and updates the HTML to use that matching set. This prevents Cloudflare/browser caches from mixing old scripts with a new layout. Edit the original files directly under `dist/` and `dist/locales/`, then run `npm run check` and commit the generated HTML and release folder as well. Builds normalize Windows line endings and produce identical URLs on Vercel. Keep older committed releases for existing tabs. HTML and the legacy unversioned files require revalidation; only content-addressed releases get immutable caching. Audio files are not copied by the build. Saved chapter positions, language preferences, and listener IDs keep their existing storage keys.

## Content and audio

- `dist/locales/ru.json`: exact Russian chapter titles, four parts, thumbnail paths, durations, sizes, and source file references.
- `dist/locales/en.json`: English chapter and part titles verified against the supplied English book PDF's contents (PDF pages 7–8) and all 24 chapter-opening headings, with measured durations and file sizes for the supplied English recordings.
- `dist/assets/`: supplied cover art and all 26 illustrations, extracted from the PDF, plus the locally served Caveat font.
- `dist/audio/ru/`: 24 chapters, foreword, and afterword. Total duration: approximately 11 hours 24 minutes.
- `dist/audio/en/`: preface and all 24 chapters. Total duration: approximately 9 hours 9 minutes. The supplied English folder has no separate afterword; its omission was confirmed by the owner.
- The chapter and afterword web copies are mono MP3 at 64 kbps (48 kbps for the two longest recordings), 24 kHz. The preface was replaced on November 25, 2026 with the supplied 128 kbps MP3, preserved without re-encoding (2:49). The files contain the full recordings; this reduces the initial collection from about 1 GB to about 300 MiB. Originals are retained in the parent workspace at `source-review/audio-originals/` and can replace the web files if desired. Regenerate durations and file sizes when replacing audio.

The foreword and afterword are outside the four numbered parts. Part 1 contains chapters 1–6, part 2 chapters 7–13, part 3 chapters 14–18, and part 4 chapters 19–24.

The English recordings were imported on December 11, 2026. All 24 chapter copies are full-length mono MP3s at 24 kHz, 64 kbps (48 kbps for chapter 20), and the preface is the exact supplied 128 kbps file. Total English audio is approximately 246 MiB. Original English recordings are retained in the parent workspace at `source-review/audio-originals-en/`. Every source decoded successfully, and the web copies match their source durations within one second. The English preface artwork localizes the original Russian label; the other chapter artwork, including the supplied chapter 13 replacement, is shared between languages.

## Languages

Both languages are enabled. Desktop links appear in the header; mobile links sit directly below the hero's listen button. Links load `?lang=ru` or `?lang=en` using the same page, layout, and audio engine. The preference is stored in `vorontsov-audiobook:language:v1`. An explicit supported language link takes priority; plain visits and unknown language codes use the saved choice, or Russian if none exists. Blocked storage still permits language selection through links. Listening position, completed chapters, and playback speed are stored separately per language. Language-specific bookends are optional, so English ends at chapter 24 while Russian retains its afterword.

To add another language:

1. Add `dist/locales/<code>.json` using the existing schema and stable track IDs.
2. Add its complete interface dictionary and language entry to `dist/locales.js`.
3. Add recordings under `dist/audio/<code>/` and measure their durations and sizes.
4. Add the expected recording count to `scripts/check.mjs` and update its ending-track assertion as needed. Run `npm run check` before enabling the language.

No redesign, framework migration, or build step is required.

## Listening progress

The single audio element prevents simultaneous chapter playback. Local storage remembers the active chapter, fractional playback time for every chapter, completed chapters, and speed. It is updated during playback and on pause, seeking, hiding the page, and leaving the page. Playback resumes only after a user gesture. Completed chapters advance to the next recording; replaying a completed recording starts at the beginning.

Progress belongs to one browser profile and one site origin. It does not sync to another device or domain. Clearing site data removes it; private browsing and blocked storage may prevent persistence. When storage is unavailable, listening remains functional and the page explains that progress cannot be saved. No cookies or login are needed by the application. A private Sites review URL may itself require the owner's platform access.

## Hidden unique listener count

Select the blank text line immediately below the footer's “Back to chapters” link to reveal the total. It is visually hidden, not access-controlled. The total combines Russian and English listeners and starts when shared storage is connected; previous listening cannot be reconstructed.

`dist/listeners.js` records a browser after the audio element emits `playing`, not on page load, a play-button click, a seek, or an MP3 download. A random ID in `vorontsov-audiobook:listener:v1` persists across visits and languages, independently of listening progress and its reset button. Repeat plays and concurrent requests for the same ID do not increase the total. Different browsers/devices, clearing site data, and private sessions can count separately; browsers that block persistent storage are skipped to avoid repeated anonymous counts. This measures unique browser IDs, not verified people.

`api/listeners.js` and `server/listeners.mjs` provide a Vercel Node.js function. The server uses the [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi), with an atomic `SADD`/`SCARD` script to deduplicate. Redis stores only hashes of random browser IDs, not IP addresses, names, chapters, or listening histories. Browser requests stay on the site's own origin; Redis credentials are server-only. Database failures never block playback or display a fabricated zero. Development, preview, and production use separate Redis keys.

Connect an Upstash Redis database to the Vercel project and enable its production environment variables, then redeploy. The server accepts `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or the Vercel integration aliases `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Use a dedicated free-plan database. The same endpoint works with `npm run dev` when these variables are set. Without configuration, it returns HTTP 503.

On December 11, 2026, the owner approved the integration terms and the dedicated `audiobook-listeners` database was connected to this project's Production and Preview environments. It uses the Free plan in Washington, D.C., with eviction and the paid Prod Pack disabled. Vercel supplies the sensitive connection variables through the integration; no credentials are stored in this repository.

## Verification

The 16 automated tests cover independent language progress and speed restoration, chapter switching, corrupt or blocked storage, seeking before metadata loads, reset behavior, completion, duration formatting, saved language preference, listener deduplication, concurrent writes, retry behavior, origin/body validation, and storage failures. The content check verifies all 51 audio/image pairs across both languages, complete interface dictionaries, the 24 numbered chapters in each language, the four part ranges, and exact file sizes. Browser QA on December 11 verified English playback, exact fractional position and speed restoration, seeking, a preface download, mobile language links in both languages, remembered preference on plain visits, and mouse selection revealing the footer count against a local test store. The Russian uppercase title, replaced preface, chapter 13 artwork, and afterword are retained.

The PDF is treated as design/content reference, not as authorization to access an unrelated server or make deadline commitments.
