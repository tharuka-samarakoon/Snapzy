import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { closestPose, rankPoses, autoTone } from "./analysis.js";

const targets = JSON.parse(readFileSync(new URL("./targets.json", import.meta.url)));
targets.forEach((pose, index) => assert.equal(closestPose(pose, targets), index));
assert.equal(closestPose([], targets), -1);
const scene = { brightness: 185, subject: null, spread: 50, cast: 10, highlights: 0 };
assert.equal(autoTone(scene).portrait, false);
assert(autoTone(scene).values[0] < 0);
const darkFace = { ...scene, subject: 35 };
assert(autoTone(darkFace).values[0] > 0);
assert(autoTone({ ...darkFace, highlights: 0.2 }).values[0] <= 5);

const imported = structuredClone(targets[1]);
imported[0][1] += 0.1;
const order = rankPoses(imported, [...targets, imported]);
assert.equal(order[0], targets.length);
assert.equal(new Set(order).size, targets.length + 1);
assert.deepEqual(rankPoses([], targets), []);
