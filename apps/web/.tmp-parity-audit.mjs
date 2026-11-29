import fs from "node:fs";
import path from "node:path";

const root = "C:/Users/berek/Downloads/C-Projects/addismender-project";

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function count(src, re) {
  return (src.match(re) || []).length;
}

function report(label, src, patterns) {
  const out = {};
  for (const [k, re] of Object.entries(patterns)) out[k] = count(src, re);
  console.log(`\n== ${label} ==`);
  for (const [k, v] of Object.entries(out)) console.log(`  ${k}: ${v}`);
  return out;
}

const patternsBoard = {
  isMoveInputLocked: /isMoveInputLocked/g,
  BoardAreaSkeleton: /BoardAreaSkeleton|GuestBoardAreaSkeleton/g,
  onPaintReady: /onPaintReady/g,
  illegalShakeKey: /illegalShakeKey/g,
  dataPlyInflight: /data-dama-ply-inflight/g,
  flushSync: /flushSync/g,
  landSfx: /playLand|landSfx|unlockAudio|playBoardLand|boardLand/g,
  Loader2: /Loader2/g,
  isFetching: /isFetching/g,
  prevHistoryLen: /prevHistoryLen/g,
  touchAction: /touchAction/g,
  darkSplit: /darkSplit/g,
  CaptureBurst: /CaptureBurst/g,
  ownAir: /ownAir/g,
  stallRecover: /stallRecover|recoverStall|PLY_STALL/g,
  forcedEvery: /\.every\(/g,
  keepSelectionIllegal: /keep selection|illegalShake|toast\.message/g,
};

const dama2d = read("dama/apps/web/src/components/game/DraughtsBoard2D.tsx");
const guest2d = read("smart-menu/src/app/(smart-menu)/m/components/GuestDraughtsBoard2D.tsx");
const dama3d = read("dama/apps/web/src/components/game/DraughtsScene3D.tsx");
const guest3d = read("smart-menu/src/app/(smart-menu)/m/components/DraughtsScene3D.tsx");

const a2 = report("dama2d", dama2d, patternsBoard);
const b2 = report("guest2d", guest2d, patternsBoard);
const a3 = report("dama3d", dama3d, patternsBoard);
const b3 = report("guest3d", guest3d, patternsBoard);

console.log("\n-- 2D deltas --");
for (const k of Object.keys(patternsBoard)) {
  if (a2[k] !== b2[k]) console.log(`  ${k}: dama=${a2[k]} guest=${b2[k]}`);
}
console.log("\n-- 3D deltas --");
for (const k of Object.keys(patternsBoard)) {
  if (a3[k] !== b3[k]) console.log(`  ${k}: dama=${a3[k]} guest=${b3[k]}`);
}

const hub = read("dama/apps/web/src/components/play/LivePlayHub.tsx");
const page = read("smart-menu/src/app/(smart-menu)/m/[venue_slug]/[table_id]/play/page.tsx");
const col = read("smart-menu/src/app/(smart-menu)/m/components/GuestPlayBoardColumn.tsx");
const home = read("dama/apps/web/src/components/home/HomePlayHub.tsx");

const hubPat = {
  loadingNull: /loading:\s*\(\)\s*=>\s*null/g,
  popSignal: /popSignal=/g,
  BoardColumnSkeleton: /BoardColumnSkeleton|GuestBoardColumnSkeleton/g,
  isMoveInputLocked: /isMoveInputLocked/g,
  moveSubmitLock: /moveSubmitLockRef|moveLockRef/g,
  pendingLocal: /pendingLocalMoveRef|pendingLocalPlyRef/g,
  illegalShakeKey: /illegalShakeKey=/g,
  onPlyAnimated: /onPlyAnimated/g,
  applyOptimistic: /applyOptimisticDraughtsMove/g,
  Loader2: /Loader2/g,
  isFetching: /isFetching/g,
  boardBusy: /boardBusy|moveSubmitBusy/g,
  boardHydrating: /boardHydrating|isRestoringGame|columnHydrat/g,
  applyGameMoveMutationPending: /applyGameMoveMutation\.isPending|submitMove.*isPending/g,
};

report("LivePlayHub", hub, hubPat);
report("play/page", page, hubPat);
report("GuestPlayBoardColumn", col, hubPat);
report("HomePlayHub", home, hubPat);

// Per-move flash suspects: Loader2 / Skeleton near board during playing
function findLines(src, re, fileLabel) {
  const lines = src.split(/\r?\n/);
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) hits.push(`${fileLabel}:${i + 1}: ${lines[i].trim()}`);
    re.lastIndex = 0;
  }
  return hits;
}

console.log("\n== Loader2 / Skeleton / isFetching suspects ==");
for (const [label, src] of [
  ["LivePlayHub", hub],
  ["play/page", page],
  ["GuestPlayBoardColumn", col],
  ["HomePlayHub", home],
  ["dama2d", dama2d],
  ["guest2d", guest2d],
  ["dama3d", dama3d],
  ["guest3d", guest3d],
]) {
  const hits = [
    ...findLines(src, /Loader2/, label),
    ...findLines(src, /isFetching/, label),
    ...findLines(
      src,
      /BoardAreaSkeleton|GuestBoardAreaSkeleton|BoardColumnSkeleton|GuestBoardColumnSkeleton/,
      label,
    ),
  ];
  for (const h of hits) console.log(h);
}

// Neo / coords / Palace
const neo = read("dama/apps/web/src/components/game/NeoCourtPiece.tsx");
const palace = read("dama/apps/web/src/components/game/PalacePieceMark.tsx");
const gneo = read("smart-menu/src/app/(smart-menu)/m/components/GuestNeoPieceMark.tsx");
const coords = read("dama/apps/web/src/components/game/BoardSquareCoords.tsx");
const gcoords = read("smart-menu/src/app/(smart-menu)/m/components/GuestBoardSquareCoords.tsx");

console.log("\n== Neo/Palace/Coords exports ==");
for (const [l, s] of [
  ["NeoCourtPiece", neo],
  ["PalacePieceMark", palace],
  ["GuestNeoPieceMark", gneo],
  ["BoardSquareCoords", coords],
  ["GuestBoardSquareCoords", gcoords],
]) {
  console.log(
    l,
    "exports:",
    [...s.matchAll(/export (?:function|const|type) (\w+)/g)].map((m) => m[1]).join(", "),
  );
}

// Backend cancel checks
const gss = read("backend/app/services/game_session_service.py");
const rest = read("backend/app/api/rest/restaurant.py");
const chal = read("backend/app/services/game_challenge_service.py");
console.log("\n== Backend ==");
console.log("start_session cancelled_prior return:", /cancelled_prior/.test(gss));
console.log("mode mismatch must_cancel:", /must_cancel = reusable_mode != mode/.test(gss));
console.log(
  "/games/start game_cancelled:",
  /game_cancelled/.test(
    rest.slice(rest.indexOf("def start_game"), rest.indexOf("def abandon_game")),
  ),
);
console.log("challenge accept broadcast:", /_broadcast_game_cancelled/.test(chal));
console.log("accept cancel before start:", /accepter_cancelled/.test(chal));
