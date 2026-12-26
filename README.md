# Free Grid

**Tic-tac-toe without limits**

![Free Grid - two stones, alternative grids and a move between them](.github/social-preview.png)

**You shape the board**

Challenge a friend or a bot on a board that takes shape with every move - shifting,
turning and changing scale, with surprising room for a stone between existing ones

One screen, no accounts or installation - play together or take on the bot with
familiar rules and new ways to outsmart your opponent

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

X starts the first game. The starting player places the first stone at the
center, and the other player chooses one of eight opening positions. Subsequent
moves snap to every free point supported by at least one remaining grid.
Existing stones never move relative to one another.

After a win, the loser starts the next game. After a draw, the opening player
switches from the previous game. Starting a new game before the current one
has finished keeps its original starter, even if the other player is currently
to move. These rules also apply when confirmed setting changes start a new game.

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
requests one short 25 ms vibration. Staying on that position, keyboard selection
and panning do not repeat it. The browser may require a previous click or tap
before allowing vibration; unsupported hardware or browser policies can prevent
it. Ordinary desktop mice cannot be made to vibrate through this browser API.

## Modes and grid previews

The default **Simple (45°)** mode is selectable in **Help & view**, alongside
the original **Free** mode. Changing mode during a game asks for confirmation
before starting a new game; cancelling keeps the current game.

Only grids with axes in 45-degree steps remain compatible. This reduces the
third turn from 57 legal positions to 37 while preserving translation, scale
changes and moves between existing stones.

Nearby proposals are emphasized when selecting a move. A dashed grid shows
one compatible interpretation, not a commitment; every legal position remains
available and the actual move still decides which grids survive. **Grid preview**
can be switched off immediately in either mode without changing the game.
A uniquely determined grid stays visible.

A win requests one longer 150 ms vibration on supported devices; draws and
input after the game has ended do not trigger another victory pulse.

## Play against the bot

**Local** is the default: two people share the screen. Select **Bot** in the
toolbar to play as X against O, then choose **Easy**, **Medium** or **Hard**
with the **Level** control. Medium is the initial level. Changing players or
level asks for confirmation when stones have already been placed; accepting
starts a new game, while cancelling preserves the current game.

The same next-game starter rules apply against the bot. You remain X and the
bot remains O; when O starts, it automatically places the first stone at the
center before your turn.

Easy chooses randomly, takes immediate wins and normally blocks immediate
losses, but can miss an early block. Medium evaluates every legal move and
looks one reply ahead. Hard searches up to three plies with alpha-beta pruning.
Both harder levels sometimes choose a weaker non-critical move, but never
deliberately skip an immediate win or a move that prevents an immediate loss.
Hard is strong, not perfect or deterministic.

The bot considers line opportunities and distinct winning threats across all
compatible grids. Occupying a threatened point is not the only defence:
eliminating its grid can also block a win. Geometry comparisons use the same
tolerance as the rules engine, including rotated and rescaled boards.

To keep play responsive, root moves are all considered, follow-up branches are
ordered and limited to twelve moves, and the search expands at most 1,200
non-leaf nodes. These limits make the search approximate rather than exhaustive.
An accessible **O is thinking** status appears before calculation; mouse,
touch and keyboard placement are unavailable during O's turn. New game and
confirmed setting changes cancel pending bot moves.

Every level works with both board modes, the standalone HTML and the offline
PWA. No server, external AI service or network connection is involved.

## Install and play offline

Open the hosted game online once, then use your browser's **Install app** or
**Add to Home Screen** action. On iPhone and iPad, use Safari's Share menu and
**Add to Home Screen**. No installation button or account is needed.

The installed app starts offline after its game and icons have been cached.
Both modes work offline. Installation requires HTTPS (or localhost when
previewing a production build); opening a `file://` HTML remains playable but
cannot install a PWA.

Deploy the complete `dist/` directory for installation support. The app shell
and icons are versioned together, old caches are cleaned only within this app's
scope, and updates do not reload a running game.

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
