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
