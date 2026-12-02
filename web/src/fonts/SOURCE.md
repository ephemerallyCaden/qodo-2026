# Vendored fonts

The opt-in reading font (`docs/features/readable-fonts.md` R7). Binary files can't be reviewed in a diff, so this note says exactly what each one is. The privacy gate skips a font's contents only when the file's SHA-256 matches the hash pinned in `.claude/skills/visual-proof/scripts/privacy.ts` (`PINNED_BINARIES`, R8). Any other byte is scanned like any other file.

## OpenDyslexic-Regular.woff2
- **What:** OpenDyslexic Regular, version 0.990 (its name table says `0.990;UKWN;OpenDyslexic-Regular`), the unmodified upstream build. It is not subset, renamed or converted: the licence's Reserved Font Name "OpenDyslexic" applies to modified versions.
- **Source:** https://github.com/antijingoist/opendyslexic/blob/77bda89f3f2069c78d81d33de43b461c2de6c48e/compiled/OpenDyslexic-Regular.woff2 (repository archived 2025-08-11; the project now lives at https://opendyslexic.org).
- **Size:** 103,336 bytes.
- **SHA-256:** `0441bc21071e42db57c217f93fbc48d3b55a2987c02814c94dc93621c42e8695`
- **Licence:** SIL Open Font License 1.1, in `OFL.txt` (the same commit's `OFL.txt`, SHA-256 `caafcccfb70fc72458fcbda812ec8f0a06cb300cbabb87eabbb30b946124394b`). The licence and its copyright notice ship next to the font in every build, as `assets/OpenDyslexic-OFL.txt` (OFL FAQ 1.20; `web/vite.config.ts` `fontLicence`).
- **Check:** `shasum -a 256 web/src/fonts/OpenDyslexic-Regular.woff2`. `test/web/dom/font-pref.test.ts` and `test/visual-proof/privacy.test.ts` fail if the file and the pin differ.
