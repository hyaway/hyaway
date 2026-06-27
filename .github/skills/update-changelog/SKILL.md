---
name: update-changelog
description: Add entries to the hyAway changelog at docs/changelog.md. Use when documenting new features, changes, bug fixes, deprecations, or security updates. Triggers when user mentions "changelog", "document changes", "release notes", or asks to record what changed.
---

# Update Changelog

Add entries to `docs/changelog.md` following Keep a Changelog format.

## Format

```markdown
# Changelog

---

## YYYY-MM-DD

### Added

- **Feature name** — User-facing description

### Changed

- Description of behavior change

### Fixed

- Description of bug fix
```

## Rules

1. Use today's date in `YYYY-MM-DD` format
2. If `docs/changelog.md` does not exist, create it with the header `# Changelog\n\n---` before adding the first date section
3. After the `# Changelog` header, the file uses a leading `---` separator. Insert new date sections immediately after it, before any existing date sections
4. Use `---` between date sections
5. Bold significant features: `**Feature** — Description`
6. Only include categories that have entries
7. Be user-focused, not implementation-focused

## Categories

- **Added**: New features
- **Changed**: Changes to existing functionality
- **Fixed**: Bug fixes
- **Deprecated**: Soon-to-be removed features
- **Removed**: Removed features
- **Security**: Security fixes
