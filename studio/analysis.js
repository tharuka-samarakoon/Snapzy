// Use face-region illumination only if PoseNet located both eyes.
// Bound corrections to avoid blowing highlights or shifting colour too far.
const bound = (n, min, max) => Math.round(Math.min(max, Math.max(min, n)));
export function autoTone({ brightness, subject, spread, cast, highlights }) {
  const portrait = Number.isFinite(subject);
  const y = portrait ? 0.65 * subject + 0.35 * brightness : brightness;
  const exposure = bound(
    65 * Math.log2(126 / Math.max(1, y)),
    -42,
    highlights > 0.12 ? 5 : 46,
  );
  const contrast = bound((56 - spread) * 0.52, -10, 22);
  const color = bound(11 - Math.abs(cast) * 0.12, 2, 11);
  const warmth = bound(-cast * 0.35, -16, 16);
  const shadows = bound((120 - y) * 0.35 + 5, 0, 32);
  const whites = bound(-highlights * 110, -38, 0);
  return {
    portrait,
    values: [exposure, contrast, color, warmth, shadows, 0, whites],
  };
}
export function closestPose(points, targets) {
  return rankPoses(points, targets)[0] ?? -1;
}
export function rankPoses(points, targets) {
  const visible = (p, i) => p[i]?.[2] > 0.35;
  if (
    ![0, 1, 2].every((i) => visible(points, i)) ||
    !(visible(points, 5) || visible(points, 6))
  )
    return [];
  const width = (p) => Math.abs(p[1][0] - p[2][0]);
  const scores = targets.map((t) => {
    let loss =
      2 * Math.abs(Math.log((0.01 + width(t)) / (0.01 + width(points)))) +
      Math.abs(t[0][1] - points[0][1]);
    for (const i of [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) {
      if (visible(t, i) !== visible(points, i)) loss += 0.16;
      else if (visible(t, i))
        loss += Math.hypot(t[i][0] - points[i][0], t[i][1] - points[i][1]);
    }
    return loss;
  });
  return scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
}
