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

The Night court palette follows the system's dark preference. A light system
uses a warm-gray Day court with darker green and coral marks. Changing the
system appearance preserves the game, focus and any active gesture; there
is no theme switch or saved theme setting.

On supported devices, snapping the mouse or a touch drag to a new legal position
requests one short 10 ms vibration. Staying on that position, keyboard selection
and panning do not repeat it. The browser may require a previous click or tap
before allowing vibration; unsupported hardware or browser policies can prevent
it. Ordinary desktop mice cannot be made to vibrate through this browser API.

## Check and build

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

**Open `dist/index.html` directly**, for example by double-clicking it. No web
server, Node.js or internet connection is needed to play the built game.
The HTML contains the compiled JavaScript, CSS, font and font license, so
you can copy that one file elsewhere and open it on its own.

The same file also works as a static website through `npm run preview` or
GitHub Pages. Barlow Condensed is bundled locally under the SIL Open Font
License; its original license is in `src/assets/barlow-license.txt` and in
the built HTML's inert `font-license` template.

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
