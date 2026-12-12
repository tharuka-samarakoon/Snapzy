import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparePose, usable } from "./match.js";
const targets = JSON.parse(
  readFileSync(new URL("./targets.json", import.meta.url)),
);
for (const target of targets) {
  assert(usable(target));
  const check = (points, brightness = 128) =>
    comparePose(target, { points, brightness });
  assert.equal(check(target), null);
  assert(check([]));
  assert(check(target, 12));
  const moved = structuredClone(target);
  moved[0][0] += 0.22;
  assert(check(moved));
}
const body = structuredClone(targets[1]);
body[10][1] -= 0.33;
assert(
  comparePose(targets[1], { points: body, brightness: 140 }).includes("hand down"),
);
console.log(
  "Five references, missing landmarks, darkness, framing and wrist checks passed",
);
import { evaluateHold } from "./match.js";
for (const points of targets) {
  const sample = { brightness: 110, points };
  const first = evaluateHold(points, sample, null);
  assert(!first.keep);
  assert(evaluateHold(points, sample, first.anchor).keep);
  const miss = evaluateHold(points, { ...sample, points: [] }, first.anchor);
  assert(!miss.keep);
  assert(!evaluateHold(points, sample, miss.anchor).keep);
  assert(!evaluateHold(points, sample, [0, 0]).keep);
}
console.log("Hold, interruption and motion checks passed");
