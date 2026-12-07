// Rubik's Cube solver: deep two-phase search (Kociemba coordinates) over 6 views
// (3 axis conjugations x forward/inverse), node-budgeted so output is deterministic.
// Input /input/<id>/cube.txt (54 facelets, U R F D L B), output /output/<id>/solution.txt.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
// Corner order URF UFL ULB UBR DFR DLF DBL DRB; edge order UR UF UL UB DR DF DL DB FR FL BL BR.
const CORNER_FACELET = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EDGE_FACELET = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const CORNER_COLOR = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
const EDGE_COLOR = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
// Six basic face turns (U R F D L B) as cubie permutations + orientation deltas.
const BASIC = [
  { cp:[3,0,1,2,4,5,6,7], co:[0,0,0,0,0,0,0,0], ep:[3,0,1,2,4,5,6,7,8,9,10,11], eo:[0,0,0,0,0,0,0,0,0,0,0,0] },
  { cp:[4,1,2,0,7,5,6,3], co:[2,0,0,1,1,0,0,2], ep:[8,1,2,3,11,5,6,7,4,9,10,0], eo:[0,0,0,0,0,0,0,0,0,0,0,0] },
  { cp:[1,5,2,3,0,4,6,7], co:[1,2,0,0,2,1,0,0], ep:[0,9,2,3,4,8,6,7,1,5,10,11], eo:[0,1,0,0,0,1,0,0,1,1,0,0] },
  { cp:[0,1,2,3,5,6,7,4], co:[0,0,0,0,0,0,0,0], ep:[0,1,2,3,5,6,7,4,8,9,10,11], eo:[0,0,0,0,0,0,0,0,0,0,0,0] },
  { cp:[0,2,6,3,4,1,5,7], co:[0,1,2,0,0,2,1,0], ep:[0,1,10,3,4,5,9,7,8,2,6,11], eo:[0,0,0,0,0,0,0,0,0,0,0,0] },
  { cp:[0,1,3,7,4,5,2,6], co:[0,0,1,2,0,0,2,1], ep:[0,1,2,11,4,5,6,10,8,9,3,7], eo:[0,0,0,1,0,0,0,1,0,0,1,1] },
];

function solvedCubie() {
  return { cp:[0,1,2,3,4,5,6,7], co:[0,0,0,0,0,0,0,0], ep:[0,1,2,3,4,5,6,7,8,9,10,11], eo:[0,0,0,0,0,0,0,0,0,0,0,0] };
}
function cloneCubie(c) { return { cp:c.cp.slice(), co:c.co.slice(), ep:c.ep.slice(), eo:c.eo.slice() }; }
// c = c * m (apply move cubie m after c)
function multiply(c, m) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let to = 0; to < 8; to++) { const f = m.cp[to]; cp[to] = c.cp[f]; co[to] = (c.co[f] + m.co[to]) % 3; }
  for (let to = 0; to < 12; to++) { const f = m.ep[to]; ep[to] = c.ep[f]; eo[to] = (c.eo[f] + m.eo[to]) & 1; }
  c.cp = cp; c.co = co; c.ep = ep; c.eo = eo;
  return c;
}
// 18 move cubies: move = face*3 + power (0 quarter, 1 half, 2 counter-quarter)
const MOVES = [];
for (let face = 0; face < 6; face++) {
  let cur = solvedCubie();
  for (let p = 0; p < 3; p++) { cur = multiply(cloneCubie(cur), BASIC[face]); MOVES.push(cur); }
}
const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

function fromFacelets(s) {
  const c = solvedCubie();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const a = s[CORNER_FACELET[i][ori]], b = s[CORNER_FACELET[i][(ori + 1) % 3]], d = s[CORNER_FACELET[i][(ori + 2) % 3]];
    c.cp[i] = CORNER_COLOR.findIndex((cc) => cc[0] === a && cc[1] === b && cc[2] === d);
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    if (j >= 0) { c.ep[i] = j; c.eo[i] = 0; }
    else { c.ep[i] = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); c.eo[i] = 1; }
  }
  return c;
}
function inverseCubie(c) {
  const inv = solvedCubie();
  for (let i = 0; i < 8; i++) inv.cp[c.cp[i]] = i;
  for (let to = 0; to < 8; to++) inv.co[to] = (3 - c.co[inv.cp[to]]) % 3;
  for (let i = 0; i < 12; i++) inv.ep[c.ep[i]] = i;
  for (let to = 0; to < 12; to++) inv.eo[to] = c.eo[inv.ep[to]];
  return inv;
}

// ---- coordinates ----
const Cnk = [[1],[1,1]];
for (let n = 2; n <= 12; n++) { Cnk.push([1]); for (let k = 1; k <= n; k++) Cnk[n].push((Cnk[n-1][k-1] || 0) + (Cnk[n-1][k] || 0)); }
const comb = (n, k) => (k < 0 || k > n ? 0 : Cnk[n][k]);

const twistOf = (c) => { let v = 0; for (let i = 6; i >= 0; i--) v = v * 3 + c.co[i]; return v; };
const flipOf = (c) => { let v = 0; for (let i = 10; i >= 0; i--) v = v * 2 + c.eo[i]; return v; };
function sliceOf(c) {
  let v = 0, k = 1;
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) { v += comb(i, k); k++; }
  return v;
}
const SLICE_GOAL = 494; // slice edges at positions 8,9,10,11
function permRank(p) {
  let v = 0;
  for (let i = 0; i < p.length; i++) { let n = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) n++; v = v * (p.length - i) + n; }
  return v;
}
function permUnrank(v, n) {
  const p = new Array(n), used = new Array(n).fill(false);
  const fact = [1,1,2,6,24,120,720,5040,40320];
  for (let i = 0; i < n; i++) {
    let k = Math.floor(v / fact[n - 1 - i]); v %= fact[n - 1 - i];
    let j = -1;
    while (k >= 0) { j++; if (!used[j]) k--; }
    p[i] = j; used[j] = true;
  }
  return p;
}
const cornerPermOf = (c) => permRank(c.cp);
const udEdgePermOf = (c) => permRank(c.ep.slice(0, 8));
const slicePermOf = (c) => permRank(c.ep.slice(8).map((x) => x - 8));

// representative cubie for a coordinate value
function repTwist(v) { const c = solvedCubie(); let s = 0; for (let i = 0; i < 7; i++) { c.co[i] = v % 3; s += c.co[i]; v = (v / 3) | 0; } c.co[7] = (3 - (s % 3)) % 3; return c; }
function repFlip(v) { const c = solvedCubie(); let s = 0; for (let i = 0; i < 11; i++) { c.eo[i] = v & 1; s += c.eo[i]; v >>= 1; } c.eo[11] = s & 1; return c; }
function repSlice(v) {
  const c = solvedCubie(); const pos = [];
  let k = 4;
  for (let i = 11; i >= 0 && k > 0; i--) { if (comb(i, k) <= v) { v -= comb(i, k); pos.unshift(i); k--; } }
  const rest = []; for (let i = 0; i < 12; i++) if (!pos.includes(i)) rest.push(i);
  pos.forEach((p, i) => { c.ep[p] = 8 + i; });
  rest.forEach((p, i) => { c.ep[p] = i; });
  return c;
}
function repCornerPerm(v) { const c = solvedCubie(); c.cp = permUnrank(v, 8); return c; }
function repUDEdge(v) { const c = solvedCubie(); const p = permUnrank(v, 8); for (let i = 0; i < 8; i++) c.ep[i] = p[i]; return c; }
function repSlicePerm(v) { const c = solvedCubie(); const p = permUnrank(v, 4); for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + p[i]; return c; }

function moveTable(size, rep, encode, moveList) {
  const t = new Int32Array(size * moveList.length);
  for (let v = 0; v < size; v++) {
    const base = rep(v);
    for (let i = 0; i < moveList.length; i++) t[v * moveList.length + i] = encode(multiply(cloneCubie(base), MOVES[moveList[i]]));
  }
  return t;
}
const ALL18 = [...Array(18).keys()];
// phase-2 moves: U U2 U' D D2 D' R2 F2 L2 B2
const P2 = [0,1,2,9,10,11,4,7,13,16];

const twistMove = moveTable(2187, repTwist, twistOf, ALL18);
const flipMove = moveTable(2048, repFlip, flipOf, ALL18);
const sliceMove = moveTable(495, repSlice, sliceOf, ALL18);
const cornerMove = moveTable(40320, repCornerPerm, cornerPermOf, P2);
const udMove = moveTable(40320, repUDEdge, udEdgePermOf, P2);
const slicePermMove = moveTable(24, repSlicePerm, slicePermOf, P2);

// BFS pruning table over (a,b) coordinate pairs
function pruneTable(sizeA, sizeB, moveA, moveB, nMoves, goalA, goalB) {
  const dist = new Int8Array(sizeA * sizeB).fill(-1);
  const queue = new Int32Array(sizeA * sizeB);
  let head = 0, tail = 0;
  const start = goalA * sizeB + goalB;
  dist[start] = 0; queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++], d = dist[cur] + 1;
    const a = (cur / sizeB) | 0, b = cur % sizeB;
    const aBase = a * nMoves, bBase = b * nMoves;
    for (let i = 0; i < nMoves; i++) {
      const nxt = moveA[aBase + i] * sizeB + moveB[bBase + i];
      if (dist[nxt] < 0) { dist[nxt] = d; queue[tail++] = nxt; }
    }
  }
  return dist;
}
const pruneTS = pruneTable(2187, 495, twistMove, sliceMove, 18, 0, SLICE_GOAL);
const pruneFS = pruneTable(2048, 495, flipMove, sliceMove, 18, 0, SLICE_GOAL);
const pruneTF = pruneTable(2187, 2048, twistMove, flipMove, 18, 0, 0);
const pruneCS = pruneTable(40320, 24, cornerMove, slicePermMove, 10, 0, 0);
const pruneUS = pruneTable(40320, 24, udMove, slicePermMove, 10, 0, 0);

// ---- axis conjugation: rotate whole cube 120 degrees about the URF-DLB diagonal ----
// Facelet geometry: R=+x U=+y F=+z. Rotation (x,y,z)->(z,x,y): R->U, U->F, F->R, L->D, D->B, B->L.
function faceletGeom(idx) {
  const face = (idx / 9) | 0, n = idx % 9, r = (n / 3) | 0, col = n % 3;
  // returns [x,y,z, normalFace]
  switch (face) {
    case 0: return [col - 1, 1, r - 1, 0];        // U
    case 1: return [1, 1 - r, 1 - col, 1];        // R
    case 2: return [col - 1, 1 - r, 1, 2];        // F
    case 3: return [col - 1, -1, 1 - r, 3];       // D
    case 4: return [-1, 1 - r, col - 1, 4];       // L
    default: return [1 - col, 1 - r, -1, 5];      // B
  }
}
const geomToIdx = new Map();
for (let i = 0; i < 54; i++) geomToIdx.set(faceletGeom(i).join(','), i);
const FACE_MAP = [2, 0, 1, 5, 3, 4]; // image of face U,R,F,D,L,B under rotation: U->F,R->U,F->R,D->B,L->D,B->L
function rotateFacelets(s) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const [x, y, z, nf] = faceletGeom(i);
    const j = geomToIdx.get([z, x, y, FACE_MAP[nf]].join(','));
    out[j] = FACES[FACE_MAP[FACES.indexOf(s[i])]];
  }
  return out.join('');
}
// A move on the rotated cube maps back to the original by inverse face map.
const FACE_MAP_INV = [1, 2, 0, 4, 5, 3];

function rank8(ep) { // rank of ep[0..7] as permutation of 0..7
  let v = 0;
  for (let i = 0; i < 8; i++) { let n = 0; for (let j = i + 1; j < 8; j++) if (ep[j] < ep[i]) n++; v = v * (8 - i) + n; }
  return v;
}
function rank4(ep) { // rank of ep[8..11]-8
  let v = 0;
  for (let i = 8; i < 12; i++) { let n = 0; for (let j = i + 1; j < 12; j++) if (ep[j] < ep[i]) n++; v = v * (12 - i) + n; }
  return v;
}
const tmpCp = new Array(8), tmpCo = new Array(8), tmpEp = new Array(12), tmpEo = new Array(12);
function applyPath(cubie, path) {
  const c = cloneCubie(cubie);
  for (const m of path) {
    const mv = MOVES[m];
    for (let to = 0; to < 8; to++) { const f = mv.cp[to]; tmpCp[to] = c.cp[f]; tmpCo[to] = (c.co[f] + mv.co[to]) % 3; }
    for (let to = 0; to < 12; to++) { const f = mv.ep[to]; tmpEp[to] = c.ep[f]; tmpEo[to] = (c.eo[f] + mv.eo[to]) & 1; }
    for (let i = 0; i < 8; i++) { c.cp[i] = tmpCp[i]; c.co[i] = tmpCo[i]; }
    for (let i = 0; i < 12; i++) { c.ep[i] = tmpEp[i]; c.eo[i] = tmpEo[i]; }
  }
  return c;
}

// ---- search ----
const AXIS = [0, 1, 2, 0, 1, 2]; // U/D, R/L, F/B by face
let nodes = 0, nodeLimit = Infinity, wallDeadline = Infinity;
class Abort extends Error {}
class Found extends Error { constructor(sol) { super('found'); this.sol = sol; } }
const FACE_OF = [0,0,0,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5];
const MOVE_ORDER = [...Array(18).keys()];

// Phase 2: find solution of length <= limit for G1 coords, or null (single DFS).
function phase2(cp, ud, sp, limit) {
  const lb = Math.max(pruneCS[cp * 24 + sp], pruneUS[ud * 24 + sp]);
  if (lb > limit) return null;
  const path = [];
  return dfs2(cp, ud, sp, limit, -1, path) ? path.slice() : null;
}
function dfs2(cp, ud, sp, rem, prevFace, path) {
  if (++nodes >= nodeLimit) throw new Abort();
  if ((nodes & 8191) === 0 && Date.now() > wallDeadline) throw new Abort();
  const h = Math.max(pruneCS[cp * 24 + sp], pruneUS[ud * 24 + sp]);
  if (h > rem) return false;
  if (rem === 0) return h === 0;
  for (let i = 0; i < 10; i++) {
    const m = P2[i], face = (m / 3) | 0;
    if (face === prevFace) continue;
    if (prevFace >= 0 && AXIS[face] === AXIS[prevFace] && face < prevFace) continue;
    path.push(m);
    if (dfs2(cornerMove[cp * 10 + i], udMove[ud * 10 + i], slicePermMove[sp * 10 + i], rem - 1, face, path)) return true;
    path.pop();
  }
  return false;
}

// Enumerate phase-1 sequences of exact length d; at each G1 goal try phase 2 within total T.
// Throws Found with the move list (in this view) on success.
let p2minCur = 7, dplusCur = 4;
const h1 = (tw, fl, sl) => Math.max(pruneTS[tw * 495 + sl], pruneFS[fl * 495 + sl], pruneTF[tw * 2048 + fl]);
function searchTarget(cubie, T) {
  const tw0 = twistOf(cubie), fl0 = flipOf(cubie), sl0 = sliceOf(cubie);
  const lb1 = h1(tw0, fl0, sl0);
  const path = [];
  const dMax = Math.min(T - p2minCur, lb1 + dplusCur);
  for (let d = lb1; d <= dMax; d++) {
    path.length = 0;
    dfs1(cubie, tw0, fl0, sl0, d, T, -1, path);
  }
}
function dfs1(cubie, tw, fl, sl, rem, T, prevFace, path) {
  if (++nodes >= nodeLimit) throw new Abort();
  if ((nodes & 8191) === 0 && Date.now() > wallDeadline) throw new Abort();
  const h = h1(tw, fl, sl);
  if (h > rem) return;
  if (rem === 0) {
    if (h !== 0) return;
    const c = applyPath(cubie, path);
    const sol2 = phase2(permRank(c.cp), rank8(c.ep), rank4(c.ep), T - path.length);
    if (sol2) throw new Found(path.concat(sol2));
    return;
  }
  for (let oi = 0; oi < 18; oi++) {
    const m = MOVE_ORDER[oi];
    const face = FACE_OF[m];
    if (face === prevFace) continue;
    if (prevFace >= 0 && AXIS[face] === AXIS[prevFace] && face < prevFace) continue;
    path.push(m);
    dfs1(cubie, twistMove[tw * 18 + m], flipMove[fl * 18 + m], sliceMove[sl * 18 + m], rem - 1, T, face, path);
    path.pop();
  }
}

// Any solution fast: minimal phase-1, first goal, optimal phase 2 for it.
function firstSolution(cubie) {
  try {
    searchTarget(cubie, 22);
  } catch (e) {
    if (e instanceof Found) return e.sol;
    throw e;
  }
  return null;
}

// Mirror through the x=0 plane: R<->L, turn direction flips.
const MIRROR_FACE = [0, 4, 2, 3, 1, 5];
function mirrorFacelets(s) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const [x, y, z, nf] = faceletGeom(i);
    const j = geomToIdx.get([-x, y, z, MIRROR_FACE[nf]].join(','));
    out[j] = FACES[MIRROR_FACE[FACES.indexOf(s[i])]];
  }
  return out.join('');
}

// Views of a cube: mirror or not, axis rotation r=0,1,2, forward/inverse (12 views),
// each a cubie to solve plus a function mapping view moves back to original moves.
function views(faceletStr) {
  const out = [];
  for (const mirrored of [false, true]) {
    let s = mirrored ? mirrorFacelets(faceletStr) : faceletStr;
    for (let r = 0; r < 3; r++) {
      if (r > 0) s = rotateFacelets(s);
      const cubie = fromFacelets(s);
      const invFace = [];
      for (let f = 0; f < 6; f++) { let g = f; for (let k = 0; k < r; k++) g = FACE_MAP_INV[g]; invFace[f] = g; }
      const toOriginal = (m) => {
        let face = invFace[(m / 3) | 0], p = m % 3;
        if (mirrored) { face = MIRROR_FACE[face]; if (p !== 1) p = 2 - p; }
        return face * 3 + p;
      };
      out.push({ cubie, map: (moves) => moves.map(toOriginal) });
      out.push({
        cubie: inverseCubie(cubie),
        map: (moves) => moves.slice().reverse().map((m) => {
          const p = m % 3;
          return toOriginal(((m / 3) | 0) * 3 + (p === 1 ? 1 : 2 - p));
        }),
      });
    }
  }
  return out;
}
function solvesOriginal(faceletStr, moves) {
  const c = fromFacelets(faceletStr);
  for (const m of moves) multiply(c, MOVES[m]);
  return c.cp.every((v, i) => v === i) && c.co.every((v) => v === 0) &&
    c.ep.every((v, i) => v === i) && c.eo.every((v) => v === 0);
}

function solveOne(faceletStr, budget) {
  const vs = views(faceletStr);
  nodes = 0;
  nodeLimit = Math.min(budget, 4000000);
  let best = null;
  try {
    const sol = firstSolution(vs[0].cubie);
    if (sol) {
      const cand = vs[0].map(sol);
      if (solvesOriginal(faceletStr, cand)) best = cand;
    }
  } catch (e) { if (!(e instanceof Abort)) throw e; }
  // Deep search: beat best one move at a time, sequential node slices per view.
  // Deterministic: slices count nodes, not time. Aborted views may retry with
  // a doubled slice in a later round if budget remains.
  let target = best ? best.length - 1 : 20;
  const baseSlice = Math.max(262144, Math.floor(budget / 16));
  for (const [p2min, dplus] of [[7, 4], [3, 6], [0, 8]]) {
    p2minCur = p2min; dplusCur = dplus;
    if (best) target = best.length - 1;
    const exhausted = new Set();
    const attempts = new Map();
    while (target >= 10 && nodes < budget) {
    if (!best && nodes > budget * 0.4 && target < 21) target++;
    let anyOpen = false;
    for (let vi = 0; vi < vs.length; vi++) {
      if (nodes >= budget) break;
      const key = vi + ':' + target;
      if (exhausted.has(key)) continue;
      anyOpen = true;
      const att = attempts.get(key) || 0;
      attempts.set(key, att + 1);
      nodeLimit = Math.min(budget, nodes + baseSlice * 2 ** att);
      try {
        searchTarget(vs[vi].cubie, target);
        exhausted.add(key);
      } catch (e) {
        if (e instanceof Found) {
          exhausted.add(key);
          const cand = vs[vi].map(e.sol);
          if (solvesOriginal(faceletStr, cand) && (!best || cand.length < best.length)) {
            best = cand;
            target = best.length - 1;
          }
          break;
        }
        if (!(e instanceof Abort)) throw e;
        if (Date.now() > wallDeadline) return best || fallback(vs, faceletStr);
      }
    }
    if (!anyOpen) {
      if (best) break;
      target++;
      if (target > 22) break;
    }
    }
    if (nodes >= budget) break;
  }
  return best || fallback(vs, faceletStr);
}
function fallback(vs, faceletStr) {
  nodeLimit = Infinity;
  try {
    const sol = firstSolution(vs[0].cubie);
    if (sol) {
      const cand = vs[0].map(sol);
      if (solvesOriginal(faceletStr, cand)) return cand;
    }
  } catch (e) { if (!(e instanceof Abort)) throw e; }
  return [];
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const TOTAL_NODES = Number(process.env.RUBIK_TOTAL_NODES ?? 550000000);
const ids = readdirSync(I).sort();
const WALL_MS = Number(process.env.RUBIK_WALL_MS ?? 56500);
const startMs = Date.now();
let pool = TOTAL_NODES;
ids.forEach((id, idx) => {
  const s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const left = ids.length - idx;
  // per-cube wall slice (table generation already spent some of the first slice)
  wallDeadline = startMs + WALL_MS * (idx + 1) / ids.length;
  const budget = Math.floor(pool / left * 1.05);
  const sol = solveOne(s, budget);
  pool -= nodes;
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), sol.map(moveName).join(' ') + '\n');
  if (process.env.RUBIK_DEBUG) console.error(id, 'len', sol.length, 'nodes', nodes);
});
