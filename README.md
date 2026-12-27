# ClipTube

[![CI](https://github.com/meet-javiya0/cliptube/actions/workflows/ci.yml/badge.svg)](https://github.com/meet-javiya0/cliptube/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A self-hosted web app to clip YouTube videos and save them as MP4, MP3 or GIF.

ClipTube runs on your own computer or server. There is no hosted version, no account, no API key and no database.

![ClipTube making an MP4 and a vertical GIF from a YouTube video](docs/images/demo.gif)

<sub>Demo at double speed. Video: [Big Buck Bunny](https://peach.blender.org/), © Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).</sub>

## Features

- **MP4, MP3 and GIF** output, with a choice of quality, bitrate, size and speed
- **Video preview**: play the video and press "Set start here" or "Set end here"
- **Several clips at once**: queue several parts of a video
- **Chapters**: pick a YouTube chapter, or make one clip for each of them
- **Vertical and square crops** for Shorts, Reels and other social media
- **Join clips** into one file, or download them together as a ZIP
- **Remembers your clips** when you reload the page
- **Real progress**, and a cancel button that really stops the work
- **Precise or fast cuts**: exact times, or a quicker cut that may start a few seconds early
- **Subtitles**: add them to MP4 clips as a track you can turn on or off
- **Timestamp links**: `?t=90` in a link sets the start time. Watch, `youtu.be`, Shorts, live and embed links all work

## Quick start with Docker

```bash
docker run -d --init --name cliptube -p 127.0.0.1:3000:4028 meetjaviya0/cliptube:latest
```

Then open [http://localhost:3000](http://localhost:3000).

Or build it from the source code:

```bash
git clone https://github.com/meet-javiya0/cliptube.git
cd cliptube
docker compose up -d --build
```

## Run without Docker

You need:

- Node.js 22 or newer
- [FFmpeg](https://ffmpeg.org/)
- A recent [yt-dlp](https://github.com/yt-dlp/yt-dlp), with a [JavaScript runtime](https://github.com/yt-dlp/yt-dlp/wiki/EJS) it can use, such as Deno

```bash
npm install
npm run build
npm start
```

Then open [http://localhost:4028](http://localhost:4028). For development, use `npm run dev` instead. Both only accept connections from your own computer; to open ClipTube to your network, run `npx next start -p 4028`.

## Settings

All settings are optional environment variables.

| Name                   | Default | Meaning                                                            |
| ---------------------- | ------- | ------------------------------------------------------------------ |
| `CLIPTUBE_PASSWORD`    | none    | Ask for this password. Any user name works.                        |
| `ALLOWED_HOSTS`        | none    | Extra host names ClipTube may be opened with, separated by commas. |
| `MAX_CONCURRENT_CLIPS` | `2`     | Clips made at the same time. Others wait.                          |
| `MAX_STORAGE_GB`       | `10`    | Disk space clips may use. New clips are refused when it is full.   |
| `CLIP_TIMEOUT_MINUTES` | `30`    | A clip that takes longer than this is stopped.                     |
| `CLIP_TTL_MINUTES`     | `30`    | How long a finished clip stays on the server.                      |

Clips can be up to 60 minutes long, and GIFs up to 30 seconds.

## Troubleshooting

**"YouTube refused the download" or "Could not load this video".** YouTube changes often, and an old yt-dlp stops working. Update yt-dlp, or get a new image:

```bash
docker pull meetjaviya0/cliptube:latest
docker rm -f cliptube
```

Then run the `docker run` command from the quick start again.

**Clips are slow.** A precise cut re-encodes the video, which takes long at 1440p and 4K. Choose a lower quality or a fast cut.

## Security

ClipTube is made for your own computer or a private network. Do not open it to the internet.

- **Password:** set `CLIPTUBE_PASSWORD` if other people are on your network. The password is only encrypted in transit behind a reverse proxy with HTTPS.
- **Host names:** ClipTube answers on `localhost` and IP addresses. To use a name such as `clips.home`, add it to `ALLOWED_HOSTS`. This stops websites from reaching ClipTube through your browser.
- **Docker image:** the build checks yt-dlp's signature before installing it.

Loading the video preview connects your browser to YouTube. The thumbnail comes from YouTube's image server.

## Legal

Downloading from YouTube may break its [Terms of Service](https://www.youtube.com/t/terms) and copyright law. Only clip videos that you own, that you have permission to use, or that are in the public domain. You are responsible for how you use this tool.

ClipTube is not connected to or endorsed by YouTube or Google.

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and see the [roadmap](ROADMAP.md) and [changelog](CHANGELOG.md).

## Built with

Next.js, React, Tailwind CSS, [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/).

## License

[MIT](LICENSE)
