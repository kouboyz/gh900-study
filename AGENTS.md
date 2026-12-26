# GH-900 Study

This is a Japanese study app for GitHub Pages. Keep the UI and learner-facing docs in Japanese.

- Use Node.js 22 and `npm ci`. Start Vite with `npm run dev`.
- Keep the Pages base path `/gh900-study/` and offline support intact.
- Preserve question IDs, choice ordering, and compatibility with saved progress and paused sessions.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for question formats and official sources.
- Run `npm run validate`, `npm test`, and `npm run build` before submitting code or data changes.
- For UI changes, check both mobile and desktop layouts. Never commit `dist/`.

See the [development guide](docs/development.md) for storage, iOS data comparison, and deployment.
