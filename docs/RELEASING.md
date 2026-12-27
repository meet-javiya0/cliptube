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
docker build --pull --no-cache -t "meetjaviya0/cliptube:$VERSION" -t meetjaviya0/cliptube:latest .
docker push "meetjaviya0/cliptube:$VERSION"
docker push meetjaviya0/cliptube:latest
```

## Afterwards

- [ ] `docker run` with the new image works
- [ ] Issues fixed by the release are closed

## Between releases

YouTube changes often and old versions of yt-dlp stop working. Rebuild and push the image about once a month, even when the code did not change.
