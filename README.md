# Free Grid

**Tic-tac-toe without limits**

![Free Grid - two stones, alternative grids and a move between them](.github/social-preview.png)

**You shape the board**

Challenge a friend on a board that takes shape with every move - shifting,
turning and changing scale, with surprising room for a stone between existing ones

Two players, one screen, no accounts or installation - just familiar rules and
new ways to outsmart your opponent

**[Play now](https://silas229.github.io/tictactoe-freegrid/)** - or open the
standalone HTML and play offline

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
to place a stone. Escape cancels a preview. The view automatically fits all
stones and legal positions, including edge moves on narrow screens. Stones
keep their screen size; view controls let you pan or recenter manually.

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
