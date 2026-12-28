# Harsh Shah — Animated Portfolio

[Open the portfolio](https://harshshah931.github.io/Portfolio/)

## Build

Use Node.js 20 or newer. Run `npm run build` in this folder to regenerate `dist/`. The build uses Node’s built-in libraries. To serve the result locally, run `python3 -m http.server 8000 --directory dist` and open `http://localhost:8000`.

## Content and presentation

- `src/content.json` contains the profile, case studies, links, skills, and achievements.
- `scripts/build.mjs` renders the HTML, project index, and screenshot captions, and versions the CSS and JavaScript filenames.
- `assets/site.css` defines typography, layout, responsive breakpoints, and animation.
- `assets/site.js` controls the project tabs, gallery, reading progress, motion preference, and legacy bookmarks.
- `assets/field-model.js`, `assets/field-gpu.js`, and `assets/motion.js` define the sculpture geometry, surface shader, and input handling.
- `assets/sculptures/` contains the poster and loop used for the knot on devices without WebGL. `assets/projects/` holds gameplay images, report previews, artwork, and project screenshots.

## Controls

The knot turns gently at rest and responds to the pointer. Drag to adjust its angle, or focus it and use the arrow keys. Home restores the viewing angle. The animation respects the visitor’s operating-system motion preference.

Choose a project to switch the featured interface. The project selector also supports cursor keys, Home, and End. Click a project card to open its case study. Demo, repository, and LinkedIn links open their own destinations. Select a screenshot to enlarge it, use the left and right keys to browse, and press Escape to close.

## GitHub Pages

The existing GitHub Actions workflow builds the site and deploys `dist/` on pushes to `main` when Pages uses GitHub Actions. Relative page and asset paths work under `/Portfolio/`, and links in the original `#/projects/SLUG` format continue to open their case studies.

## Automatic public GitHub synchronization

The existing Pages workflow runs hourly (best effort), on main pushes and on manual dispatch. Feature branch pushes run tests only; deployment is restricted to main. No new dependencies, database or hosting service is required.

- All discoverable public owned and collaborator repositories are listed, including forks (labelled as forks). Duplicate repository identities are removed. Curated projects keep their existing design and links; all additional public repositories use the same project gallery and individual project pages. The portfolio repository itself is excluded.
- Public repositories with discoverable authored pull requests are listed separately; GitHub search caps results at 1,000 and does not represent every contribution.
- Private, internal and unverified repositories are excluded. Curated project case studies and associated asset directories are only published when positively verified public. Optional exclusions can be set in src/sync-config.json.
- Existing certificates and experience remain unchanged. No LinkedIn posts, Drive files, or other personal-account data are fetched.

### One-time setup (before merging/deploying)

Create a classic GitHub personal access token with **no scopes**, for public read access only, and store it in this repository's Actions secret named PORTFOLIO_GITHUB_TOKEN. Set an expiry and renew when needed. Accept collaborator invitations. Do not grant private-repository access or write scopes. GitHub or organization policies may restrict collaborator discoverability; validate the token against your expected public repositories before deploying. A missing or failed token blocks automatic deployment instead of silently omitting collaborators.

Never paste credentials into source files, browser JavaScript, chat or Git history. The generated snapshot is ignored by Git and excluded from the deployed site. A failed sync keeps the previous deployment; if a repository becomes private, previously public information is removed on the next successful deploy, not immediately, and caches/history may retain it.

Run npm test for isolated tests, npm run sync with configured environment variables, and REQUIRE_PORTFOLIO_SYNC=1 npm run build for the synchronized local build. Without a snapshot the local build previews the original curated content. Scheduled runs can be delayed or disabled by GitHub after inactivity.

### Automatically generated project case studies

New public projects use the existing case-study layout. During every sync, the public default-branch README is fetched for non-curated repositories and concise plain-text overview, workflow, and feature sections are extracted from its contents. Code blocks, markup, installation commands and potentially sensitive patterns are excluded, and raw README files are not deployed. No model or paid service is required. The extractor is heuristic and does not invent undocumented facts; absent or oversized READMEs fall back to the repository description or a verified project-specific public description, when available. Existing manually curated case studies remain unchanged.
