---
name: create-release
description: Create a GitHub release for hyAway by updating the changelog and tagging commits. Use when user wants to "release", "publish", "tag a version", or "create a release". Handles changelog updates and git tagging with date format (v2026.01.28).
---

# Create Release

Create releases with changelog entry and git tag.

## Tag Format

`vYYYY.MM.DD` (e.g., `v2026.01.28`)

If a tag for today's date already exists on origin, stop and inform the user that only one release per calendar day is supported with this tag format. Ask them to confirm whether they want to retag (and provide the delete commands) or abort.

## Process

1. **Update changelog** for today's date in `docs/changelog.md`
2. **Commit** if there are uncommitted changes
3. **Push branch first**: `git push` (important: push before tagging!)
4. **Tag**: `git tag -m "Release v2026.01.28" v2026.01.28`
5. **Push tag**: `git push origin v2026.01.28`
6. **Output Discord summary**: end with a copy-pastable fenced Markdown summary based on the dated changelog entry

> **Why push before tagging?** `git push --follow-tags` only pushes tags pointing to commits in the push range. If HEAD is already on remote, the tag won't be included. Pushing branch first, then tagging and pushing the tag separately avoids this issue.

Once the tag reaches the remote, it triggers:

- GitHub release with changelog content extracted
- Docker image tagged `ghcr.io/hyaway/hyaway:v2026.01.28`

## Final Discord Summary

After verifying the remote tag, include a copy-pastable Discord announcement in a fenced `markdown` code block. Build it from the release's dated changelog entry.

Use this format:

````markdown
```markdown
New **hyAway** release:

- **Feature name** — User-facing release note
- **Another feature** — User-facing release note

Full changelog:
https://docs.hyaway.com/changelog#_YYYY-MM-DD
```
````

Guidelines:

- Use the release date from the tag/changelog for the changelog URL anchor.
- Prefer the most important user-facing `Added` entries. Include `Changed` or `Fixed` entries only if they affect end-user behavior (e.g., a breaking change or a highly visible bug fix). Omit internal refactors, dependency bumps, and developer-only fixes.
- Keep bullets concise and Discord-friendly; preserve the `**Name** — Description` style.
- The fenced Markdown block should be the final thing the user can copy.

## Commands

```bash
# Verify changelog date matches release tag
rg "^## 2026-01-28$" docs/changelog.md
# If this returns no match, stop immediately and ask the user to add or confirm the changelog entry before proceeding with the tag steps.

# Check whether the tag already exists locally or remotely
git tag --list v2026.01.28
git ls-remote --tags origin refs/tags/v2026.01.28

# Push branch first
git push

# Create release tag with a message
git tag -m "Release v2026.01.28" v2026.01.28

# Push the tag
git push origin v2026.01.28

# Tag specific commit
git tag -m "Release v2026.01.28" v2026.01.28 <commit-hash>

# Verify remote tag
git ls-remote --tags origin refs/tags/v2026.01.28

# Delete tag (if needed to redo)
git tag -d v2026.01.28
git push origin :refs/tags/v2026.01.28
```

## Important

- Changelog entry date must match tag: `v2026.01.28` expects `## 2026-01-28`
- Tag must point to commit containing the changelog entry
- This repo may have `tag.gpgSign=true`; plain `git tag vYYYY.MM.DD` can fail with `fatal: no tag message?`. Use `git tag -m "Release vYYYY.MM.DD" vYYYY.MM.DD` so signed or annotated tag configuration has an explicit message.
- Check both local and remote tags before creating a release tag, because the local tag may be absent even if the release already exists on origin.
