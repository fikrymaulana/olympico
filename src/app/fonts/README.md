# Fonts

Self-hosted so builds and the dev server never depend on Google Fonts (KI-066).

| File | Font | Source | Licence |
|---|---|---|---|
| `fredoka-latin-variable.woff2` | Fredoka, weights 300 to 700, Latin subset | `@fontsource-variable/fredoka@5.3.0` (npm), file `files/fredoka-latin-wght-normal.woff2` | SIL OFL 1.1, `OFL-Fredoka.txt` |
| `lexend-latin-variable.woff2` | Lexend, weights 100 to 900, Latin subset | `@fontsource-variable/lexend@5.3.0` (npm), file `files/lexend-latin-wght-normal.woff2` | SIL OFL 1.1, `OFL-Lexend.txt` |

Downloaded 2026-11-21 with owner approval. Package tarball SHA-256:
- fredoka: `6660227ef811b44842c55d1e0cbe461a9811962cb4b93249aeda892f1f70f24b`
- lexend: `16872fd283fcb74c9eaab6e806b9766dfaa49e7da79a2e9915b0794e78082444`

The Latin subset covers U+0000-00FF and U+2000-206F, which includes × ÷ ° and …. Indonesian uses the same letters. If a later language needs other scripts, add that subset file the same way.
