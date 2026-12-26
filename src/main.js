import "./styles.css";
import { newGame, legalMoves, play, nextStartingPlayer } from "./game.js";
import { project, unproject, fitCamera, alignmentAngle } from "./camera.js";
import { nearestMove, SNAP_RADIUS } from "./interaction.js";
import { samePoint } from "./geometry.js";
import { chooseBotMove } from "./bot.js";

const board = document.querySelector("#board");
const status = document.querySelector("#status");
const error = document.querySelector("#error");
const hint = document.querySelector("#hint");
const possibilities = document.querySelector("#possibilities");
const panButton = document.querySelector("#pan");
const modeSelect = document.querySelector("#mode");
const gridPreview = document.querySelector("#grid-preview");
const rules = document.querySelector("#rules");
const rulesText = rules.textContent;
const playerTabs = [...document.querySelectorAll("[data-opponent]")];
const difficultySelect = document.querySelector("#difficulty");
const botLevel = document.querySelector("#bot-level");
let againstBot = false;
let difficulty = "medium";
let botTimer = 0;
let limitRotation =
  new URLSearchParams(location.search).get("angles") !== "free";

function syncMode() {
  board.classList.toggle("simplified", limitRotation);
  modeSelect.value = limitRotation ? "45" : "free";
  rules.textContent =
    rulesText + (limitRotation ? " Grids turn only in 45-degree steps." : "");
}
syncMode();

let game = newGame({ limitRotation });
let selection = null;
let panMode = false;
let active = null;
let camera = { center: { x: 0, y: 0 }, scale: 160, angle: 0 };
let cameraTarget = null;
let animation = 0;

const isBotTurn = () => againstBot && game.turn === "O" && !game.outcome;

const viewport = () => ({
  width: board.clientWidth,
  height: board.clientHeight,
});
const svg = (name, attributes = {}) => {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  return element;
};

function symbol(point, player, preview = false) {
  const group = svg("g", {
    transform: `translate(${point.x} ${point.y})`,
    class: `stone ${player.toLowerCase()}${preview ? " preview" : ""}`,
  });
  if (!preview) group.dataset.stone = player;
  if (player === "X") {
    group.append(svg("path", { d: "M-14-14 L14 14 M14-14 L-14 14" }));
  } else {
    group.append(svg("circle", { r: 16 }));
  }
  return group;
}

function line(points, className) {
  const start = project(points[0], camera, viewport());
  const end = project(points[2], camera, viewport());
  return svg("line", {
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    class: className,
  });
}

function render() {
  const size = viewport();
  board.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  board.dataset.turn = game.outcome?.winner ?? game.turn;
  board.setAttribute("aria-busy", String(isBotTurn() && error.hidden));
  board.setAttribute("aria-disabled", String(isBotTurn()));
  board.replaceChildren();

  const shownGrid =
    game.grids.length === 1
      ? game.grids[0]
      : gridPreview.checked && selection && !panMode
        ? game.grids.find((grid) =>
            grid.points.some((point) => samePoint(point, selection)),
          )
        : null;
  if (shownGrid) {
    const points = shownGrid.points;
    for (const indices of [
      [0, 2],
      [3, 5],
      [6, 8],
      [0, 6],
      [1, 7],
      [2, 8],
    ]) {
      const start = project(points[indices[0]], camera, size);
      const end = project(points[indices[1]], camera, size);
      board.append(
        svg("line", {
          x1: start.x,
          y1: start.y,
          x2: end.x,
          y2: end.y,
          class: game.grids.length === 1 ? "grid-line" : "grid-preview",
        }),
      );
    }
  }

  const moves = legalMoves(game);
  const focus =
    limitRotation && selection && !panMode
      ? project(selection, camera, size)
      : null;
  for (const move of moves) {
    const point = project(move, camera, size);
    const selected = selection?.id === move.id;
    const marker = svg("circle", {
      cx: point.x,
      cy: point.y,
      r: selected ? 5 : 4,
      class: selected ? "marker selected" : "marker",
    });
    marker.dataset.move = move.id;
    if (
      !selected &&
      focus &&
      Math.hypot(point.x - focus.x, point.y - focus.y) <= 96
    ) {
      marker.dataset.near = "true";
    }
    board.append(marker);
  }

  for (const stone of game.stones) {
    board.append(symbol(project(stone, camera, size), stone.player));
  }
  if (selection && !panMode && !game.outcome) {
    board.append(symbol(project(selection, camera, size), game.turn, true));
  }
  if (game.outcome?.winner) board.append(line(game.outcome.line, "win-line"));

  status.dataset.turn = board.dataset.turn;
  status.textContent = game.outcome
    ? game.outcome.winner
      ? `${game.outcome.winner} wins!`
      : "Draw."
    : isBotTurn()
      ? "O is thinking"
      : `${game.turn} to move`;
  possibilities.textContent =
    game.stones.length < 2
      ? "The grid is still open."
      : `${game.grids.length} possible grids · ${moves.length} open positions`;
  hint.textContent = panMode
    ? "Drag to pan. Turn off Pan view to place a stone."
    : "";
  hint.hidden = !panMode;
}

function report(failure) {
  cancelBotTurn();
  error.hidden = false;
  error.textContent = "The game could not be updated. Please restart the game.";
  console.error("Tic-Tac-Toe:", failure);
  board.setAttribute("aria-busy", "false");
  status.textContent = "Restart to continue";
}

function guarded(action) {
  try {
    action();
  } catch (failure) {
    report(failure);
  }
}

function cancelCameraAnimation() {
  cancelAnimationFrame(animation);
  animation = 0;
  cameraTarget = null;
}

function releaseCapture(pointerId) {
  if (pointerId !== undefined && board.hasPointerCapture(pointerId)) {
    board.releasePointerCapture(pointerId);
  }
}

function clearInteraction() {
  const pointerId = active?.id;
  active = null;
  selection = null;
  releaseCapture(pointerId);
}

function recenter(animate = true) {
  if (active) return;
  const angle =
    game.grids.length === 1
      ? alignmentAngle(game.grids[0], camera.angle)
      : camera.angle;
  const moves = legalMoves(game);
  const target = fitCamera([...game.stones, ...moves], viewport(), angle);
  const sameTarget =
    cameraTarget &&
    Math.abs(cameraTarget.center.x - target.center.x) < 1e-9 &&
    Math.abs(cameraTarget.center.y - target.center.y) < 1e-9 &&
    Math.abs(cameraTarget.scale - target.scale) < 1e-9 &&
    Math.abs(cameraTarget.angle - target.angle) < 1e-9;
  if (sameTarget) return;
  if (
    !cameraTarget &&
    Math.abs(camera.center.x - target.center.x) < 1e-9 &&
    Math.abs(camera.center.y - target.center.y) < 1e-9 &&
    Math.abs(camera.scale - target.scale) < 1e-9 &&
    Math.abs(camera.angle - target.angle) < 1e-9
  )
    return;

  cancelAnimationFrame(animation);
  animation = 0;
  const start = camera;
  const started = performance.now();
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = animate && !reduceMotion ? 220 : 0;
  cameraTarget = target;

  const frame = (now) =>
    guarded(() => {
      const progress = duration ? Math.min(1, (now - started) / duration) : 1;
      const eased = 1 - (1 - progress) ** 3;
      camera = {
        center: {
          x: start.center.x + (target.center.x - start.center.x) * eased,
          y: start.center.y + (target.center.y - start.center.y) * eased,
        },
        scale: start.scale + (target.scale - start.scale) * eased,
        angle: start.angle + (target.angle - start.angle) * eased,
      };
      render();
      if (progress < 1) {
        animation = requestAnimationFrame(frame);
      } else {
        animation = 0;
        cameraTarget = null;
      }
    });

  if (!duration) {
    camera = target;
    cameraTarget = null;
    render();
  } else {
    animation = requestAnimationFrame(frame);
  }
}

function cancelBotTurn() {
  clearTimeout(botTimer);
  botTimer = 0;
}

function scheduleBotTurn() {
  if (!isBotTurn()) return;
  clearInteraction();
  botTimer = setTimeout(() => {
    botTimer = 0;
    guarded(() => {
      if (!isBotTurn()) return;
      const move = chooseBotMove(game, difficulty);
      if (!move) throw new Error("The bot did not select a move.");
      placeMove(move.id);
    });
  }, 300);
}

function placeMove(moveId) {
  game = play(game, moveId);
  selection = null;
  render();
  recenter();
  if (game.outcome?.winner) vibrate(150);
  scheduleBotTurn();
}

function commit() {
  if (!selection || panMode || game.outcome || isBotTurn()) return;
  placeMove(selection.id);
}

function pointer(event) {
  const rect = board.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function vibrate(duration) {
  if (
    typeof navigator.vibrate === "function" &&
    navigator.userActivation?.hasBeenActive !== false
  ) {
    navigator.vibrate(duration);
  }
}

function selectAt(point) {
  if (isBotTurn()) return;
  const next = nearestMove(
    point,
    legalMoves(game),
    camera,
    viewport(),
    selection?.id,
  );
  const snapped = next && next.id !== selection?.id;
  if (next) cancelCameraAnimation();
  selection = next;
  render();
  if (snapped) vibrate(25);
}

board.addEventListener("pointerdown", (event) =>
  guarded(() => {
    if (
      active ||
      isBotTurn() ||
      event.button !== 0 ||
      (game.outcome && !panMode)
    )
      return;
    cancelCameraAnimation();
    active = {
      id: event.pointerId,
      start: pointer(event),
      center: { ...camera.center },
    };
    board.setPointerCapture(event.pointerId);
    if (!panMode) selectAt(pointer(event));
  }),
);

board.addEventListener("pointermove", (event) =>
  guarded(() => {
    if (isBotTurn()) return;
    if (active && active.id !== event.pointerId) return;
    if (panMode && active) {
      const fixedCamera = { ...camera, center: active.center };
      const start = unproject(active.start, fixedCamera, viewport());
      const current = unproject(pointer(event), fixedCamera, viewport());
      camera = {
        ...camera,
        center: {
          x: active.center.x + start.x - current.x,
          y: active.center.y + start.y - current.y,
        },
      };
      render();
    } else if (!panMode && (active || event.pointerType === "mouse")) {
      selectAt(pointer(event));
    }
  }),
);

board.addEventListener("pointerup", (event) =>
  guarded(() => {
    if (active?.id !== event.pointerId) return;
    const point = pointer(event);
    const size = viewport();
    const inside =
      point.x >= 0 &&
      point.y >= 0 &&
      point.x <= size.width &&
      point.y <= size.height;
    active = null;
    releaseCapture(event.pointerId);
    if (!panMode && inside) {
      selectAt(point);
      commit();
    } else {
      selection = null;
      render();
    }
  }),
);

for (const eventName of ["pointercancel", "lostpointercapture"]) {
  board.addEventListener(eventName, (event) =>
    guarded(() => {
      if (active?.id !== event.pointerId) return;
      active = null;
      selection = null;
      releaseCapture(event.pointerId);
      render();
    }),
  );
}

board.addEventListener("pointerleave", () =>
  guarded(() => {
    if (!active && selection) {
      selection = null;
      render();
    }
  }),
);

board.addEventListener("keydown", (event) =>
  guarded(() => {
    if (event.key === "Escape") {
      clearInteraction();
      render();
      return;
    }
    if (isBotTurn()) {
      if (
        ["Enter", " ", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(
          event.key,
        )
      ) {
        event.preventDefault();
      }
      return;
    }
    if (active) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      commit();
      return;
    }
    if (
      !["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)
    )
      return;
    event.preventDefault();
    if (panMode || game.outcome) return;
    const moves = legalMoves(game);
    if (!moves.length) return;
    const index = moves.findIndex((move) => move.id === selection?.id);
    const backwards = event.key === "ArrowLeft" || event.key === "ArrowUp";
    const next =
      index < 0
        ? 0
        : (index + (backwards ? -1 : 1) + moves.length) % moves.length;
    cancelCameraAnimation();
    selection = moves[next];
    const point = project(selection, camera, viewport());
    const size = viewport();
    if (
      point.x < SNAP_RADIUS ||
      point.y < SNAP_RADIUS ||
      point.x > size.width - SNAP_RADIUS ||
      point.y > size.height - SNAP_RADIUS
    ) {
      cancelCameraAnimation();
      camera = { ...camera, center: { x: selection.x, y: selection.y } };
    }
    render();
  }),
);

panButton.addEventListener("click", (event) =>
  guarded(() => {
    clearInteraction();
    panMode = !panMode;
    event.currentTarget.setAttribute("aria-pressed", String(panMode));
    board.classList.toggle("panning", panMode);
    render();
  }),
);

document
  .querySelector("#center")
  .addEventListener("click", () => guarded(() => recenter()));
function restart() {
  cancelBotTurn();
  cancelCameraAnimation();
  clearInteraction();
  panMode = false;
  game = newGame({ limitRotation, startingPlayer: nextStartingPlayer(game) });
  error.hidden = true;
  panButton.setAttribute("aria-pressed", "false");
  board.classList.remove("panning");
  render();
  recenter(false);
  scheduleBotTurn();
}

document
  .querySelector("#restart")
  .addEventListener("click", () => guarded(restart));
modeSelect.addEventListener("change", () =>
  guarded(() => {
    const next = modeSelect.value === "45";
    if (next === limitRotation) return;
    if (
      game.stones.length &&
      !window.confirm("Changing mode starts a new game. Continue?")
    ) {
      modeSelect.value = limitRotation ? "45" : "free";
      return;
    }
    limitRotation = next;
    syncMode();
    restart();
  }),
);
gridPreview.addEventListener("change", () => guarded(render));

function syncOpponent() {
  for (const tab of playerTabs) {
    const selected = (tab.dataset.opponent === "bot") === againstBot;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  botLevel.hidden = !againstBot;
  difficultySelect.value = difficulty;
}

for (const tab of playerTabs) {
  tab.addEventListener("click", () =>
    guarded(() => {
      const next = tab.dataset.opponent === "bot";
      if (next === againstBot) return;
      if (
        game.stones.length &&
        !window.confirm("Changing players starts a new game. Continue?")
      )
        return;
      againstBot = next;
      syncOpponent();
      restart();
    }),
  );
}

document.querySelector("#players").addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index = playerTabs.indexOf(document.activeElement);
  const next =
    event.key === "Home" ? 0 : event.key === "End" ? 1 : (index + 1) % 2;
  playerTabs[next].click();
  playerTabs
    .find((tab) => tab.getAttribute("aria-selected") === "true")
    .focus();
});

difficultySelect.addEventListener("change", () =>
  guarded(() => {
    const next = difficultySelect.value;
    if (next === difficulty) return;
    if (
      game.stones.length &&
      !window.confirm("Changing level starts a new game. Continue?")
    ) {
      difficultySelect.value = difficulty;
      return;
    }
    difficulty = next;
    restart();
  }),
);

window.addEventListener("blur", () =>
  guarded(() => {
    if (active || selection) {
      clearInteraction();
      render();
    }
  }),
);

let observedSize = viewport();
new ResizeObserver(() =>
  guarded(() => {
    const size = viewport();
    if (
      size.width === observedSize.width &&
      size.height === observedSize.height
    )
      return;
    observedSize = size;
    clearInteraction();
    render();
    recenter(false);
  }),
).observe(board);

guarded(() => {
  render();
  recenter(false);
});

if (location.protocol === "http:" || location.protocol === "https:") {
  for (const [rel, href] of [
    ["manifest", "./manifest.webmanifest"],
    ["apple-touch-icon", "./apple-touch-icon.png"],
  ]) {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    document.head.append(link);
  }
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch((failure) => {
      error.hidden = false;
      error.textContent = "Offline installation could not be enabled.";
      console.error("Free Grid offline installation:", failure);
    });
  }
}
