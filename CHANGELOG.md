# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.1.0] - 2026-12-27

### Added

- GIF clips of up to 30 seconds.
- Video preview with "Set start here" and "Set end here".
- Several clips can be queued, each with real progress and a cancel button.
- Fast cuts, and subtitles for MP4 clips.
- Links with a start time (`?t=90`), and live, mobile and music.youtube.com links.
- Settings for the number of simultaneous clips, the time limit and how long clips are kept.
- Automatic tests.
- Open source project files: license, contributing guide, code of conduct, security policy, roadmap, issue forms and automatic checks.

### Changed

- The page now uses `/api/video` and `/api/clips`. The old `/api/clip`, `/api/formats` and `/api/youtube-meta` routes are gone.
- `npm start` runs the production build, and only accepts connections from your own computer.
- Docker Compose only opens the port to your own computer by default.
- Node.js 22 or newer is required.

### Fixed

- The chosen video quality was ignored.
- MP4 clips often failed with "403 Forbidden".
- yt-dlp kept running after the user left the page.
- The upload date showed "Invalid Date", and the size estimate was far too low.
- Building the Docker image from a fresh clone failed.

### Security

- Updated Next.js to fix known vulnerabilities.
- Requests are checked on the server, and errors no longer show server paths.

## [1.0.0] - 2026-06-04

- First Docker image, with MP4 and MP3 clips.

[Unreleased]: https://github.com/meet-javiya0/cliptube/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/meet-javiya0/cliptube/releases/tag/v1.1.0
[1.0.0]: https://hub.docker.com/r/meetjaviya0/cliptube
