# Release checklist

For maintainers.

## Choose the version

- **Patch** (1.1.0 to 1.1.1): only fixes
- **Minor** (1.1.0 to 1.2.0): new features, nothing breaks
- **Major** (1.1.0 to 2.0.0): users have to change something

## Prepare

- [ ] The checks on `main` pass
- [ ] `npm audit --omit=dev` shows nothing serious
- [ ] A real MP4, MP3 and GIF clip work
- [ ] In `CHANGELOG.md`, "Unreleased" is renamed to the version and date, and the links at the bottom are updated
- [ ] `npm version <version> --no-git-tag-version` was run
- [ ] These changes are merged into `main` with a pull request

## Publish

```bash
VERSION=1.1.0
git switch main && git pull --ff-only
git tag -a "v$VERSION" -m "v$VERSION"
git push origin "v$VERSION"
gh release create "v$VERSION" --title "v$VERSION" --notes "See CHANGELOG.md"
```

The tag starts the "Publish Docker image" workflow. It builds the image for Intel/AMD and ARM computers, and uploads it as `latest` and with the version number.

## Afterwards

- [ ] The "Publish Docker image" workflow passed, without a warning about a missing token
- [ ] `docker run` with the new image works
- [ ] Issues fixed by the release are closed

## Between releases

YouTube changes often and old versions of yt-dlp stop working. The same workflow rebuilds the newest release on the first day of every month. To do it sooner, run it by hand on the Actions page.

## One-time setup

The workflow needs permission to upload to Docker Hub:

1. On Docker Hub, open Account settings, then Personal access tokens, and create a token with "Read & Write" access.
2. On GitHub, open the repository's Settings, then Secrets and variables, then Actions. Add a secret named `DOCKERHUB_TOKEN` with the token as its value.
