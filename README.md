# ClipTube

A lightweight, stateless web application to clip and download segments from YouTube videos.

## Features

- **Fully Independent**: No YouTube Data API keys or Google Cloud setup required. All metadata is fetched using `yt-dlp`.
- **Stateless Architecture**: No databases required. All processing is done on-the-fly.
- **High-Quality Clipping**: Download exact segments in MP4 (video) or MP3 (audio) formats.
- **Secure & Private**: No user data is stored; files are processed temporarily and immediately delivered.
- **Powered by yt-dlp**: Reliable and fast metadata extraction and media fetching.

## Tech Stack

- **Frontend**: Next.js 15, React 19, Tailwind CSS
- **Backend**: Next.js API Routes (Node.js)
- **Media Engine**: [yt-dlp](https://github.com/yt-dlp/yt-dlp) & FFmpeg

## Getting Started

### Prerequisites

- Node.js 20+
- FFmpeg installed on your system
- yt-dlp installed on your system

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Deployment

This project is optimized for containerized environments.

### Docker

Build and run using the optimized multi-stage Dockerfile:

```bash
docker-compose up -d --build
```

The application will be available at [http://localhost:3000](http://localhost:3000).

The Docker image uses Next.js **Standalone mode** for a minimal production footprint.

## License

MIT