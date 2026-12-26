# Free-grid Tic-Tac-Toe

A local two-player game where the square 3x3 board emerges from your moves.
Every stone must fit at least one shared grid, but its position, rotation and
spacing stay open until the moves determine them.

All gameplay, geometry and rendering run in the browser. There is no backend,
API, telemetry or CDN dependency. Bots are planned for a later version.

## Run locally

Use Node.js 24 or a newer supported release:

```sh
npm install
npm run dev
```

Open the local address printed in the terminal. Node.js is a development tool,
not a requirement for the deployed game.

## Play

X starts at the center. O chooses one of eight opening positions. Subsequent
moves snap to every free point supported by at least one remaining grid.
Existing stones never move relative to one another.

Hover and click with a mouse, or drag and release on a touch screen. Releasing
away from a legal position cancels the move. Three matching stones in a full
grid row, column or diagonal win; nine stones without a winner draw.

Focus the board and use arrow keys to choose a position, then Enter or Space
to place a stone. Escape cancels a preview. View controls allow panning when
a small screen cannot show all positions at readable spacing.

## Check and build

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

The build in `dist/` is a static website. All runtime assets are bundled locally;
a loaded game does not need further network access.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` checks the game, builds it and
deploys `dist/` on pushes to `main` or manual runs.

1. Push the repository to GitHub.
2. In **Settings > Pages > Build and deployment**, select **GitHub Actions**.
3. Push to `main` or run **Deploy to GitHub Pages**.

Relative build asset URLs support both repository subpaths and custom domains.
No repository has been created on GitHub and no deployment has been triggered
by the local implementation.

## Implementation

The pure rule engine lives in `src/geometry.js` and `src/game.js`. The camera
projects world positions without scaling the stone symbols. Mouse, touch and
keyboard inputs all confirm the same legal move IDs.

Local design and geometry notes live in `docs/`. That directory is intentionally
excluded from version control.
