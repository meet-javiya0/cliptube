# Contributing to ClipTube

Thank you for helping. Bug reports, ideas, documentation and code are all welcome.

## Report a bug or suggest a feature

[Open an issue](https://github.com/meet-javiya0/cliptube/issues/new/choose) and fill in the form. Search the existing issues first.

Do not report security problems in a public issue. See [SECURITY.md](SECURITY.md).

## Change the code

For anything bigger than a small fix, open an issue first so we can agree on the approach.

1. Fork the repository and clone your fork.
2. Install the tools listed under "Run without Docker" in the [README](README.md).
3. Create a branch: `git switch -c fix/short-description`
4. Install and start:

   ```bash
   npm install
   npm run dev
   ```

5. Make your change, and add or update tests in `tests/` when behaviour changes.
6. Run the same checks as the automatic ones:

   ```bash
   npm run lint
   npm run type-check
   npm test
   npm run build
   npx playwright install chromium   # only the first time
   npm run test:e2e
   ```

   To use the Chrome you already have, skip the install and run `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`.

7. If users will notice the change, add a line under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).
8. Open a pull request against `main`.

The automatic tests do not contact YouTube. The browser tests use a stand-in for yt-dlp that makes test videos. If you change how clips are made, also create one real MP4, MP3 and GIF, and say so in the pull request.

## Commit messages

Start with a type, then say what changed: `fix: keep the chosen quality`. Use `feat`, `fix`, `docs`, `test`, `refactor` or `chore`.

## Where things are

| Path                     | What it does                                         |
| ------------------------ | ---------------------------------------------------- |
| `src/app/video-clipper/` | The page and its components                          |
| `src/app/api/`           | The HTTP API                                         |
| `src/lib/`               | Code shared by the browser and the server            |
| `src/lib/server/`        | Runs yt-dlp and FFmpeg, and stores finished clips    |
| `tests/`                 | Unit tests                                           |
| `e2e/`                   | Browser tests                                        |

## License

By contributing, you agree that your work is released under the [MIT License](LICENSE).
