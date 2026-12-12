// PoseNet coordinates are fractions of the image. Ignore unreliable landmarks.
const visible = (p, i) => p?.[i]?.[2] >= 0.35;
const eyes = (p) => Math.abs(p[1][0] - p[2][0]);
export function usable(p) {
  return (
    visible(p, 0) &&
    visible(p, 1) &&
    visible(p, 2) &&
    eyes(p) > 0.017 &&
    (visible(p, 5) || visible(p, 6))
  );
}
export function comparePose(target, { brightness, points: p }, si = false) {
  const hint = (a, b) => (si ? b : a);
  if (!usable(target))
    return hint(
      "Try a reference showing eyes and shoulders",
      "ඇස් සහ උරහිස් පෙනෙන රූපයක් තෝරන්න",
    );
  if (brightness < 36)
    return hint("Move into more light", "තව එළිය තියෙන තැනකට යන්න");
  if (brightness > 228) return hint("Find softer light", "එළිය අඩු තැනකට යන්න");
  if (!usable(p))
    return hint(
      "Keep your eyes and shoulders in frame",
      "ඇස් සහ උරහිස් කැමරාවට පෙන්වන්න",
    );
  const scale = eyes(p) / eyes(target);
  if (scale > 1.43) return hint("Step back a little", "ටිකක් පස්සට යන්න");
  if (scale < 0.68) return hint("Come a little closer", "ටිකක් ළං වෙන්න");
  if (Math.abs(p[0][0] - target[0][0]) > 0.13)
    return hint("Move toward the center", "මැද පැත්තට එන්න");
  const dy = p[0][1] - target[0][1];
  if (Math.abs(dy) > 0.13)
    return dy > 0
      ? hint("Move higher in the frame", "රාමුවේ තව ටිකක් ඉහළට එන්න")
      : hint("Move lower in the frame", "රාමුවේ තව ටිකක් පහළට එන්න");
  const tilt = (a) => (a[1][1] - a[2][1]) / eyes(a);
  if (Math.abs(tilt(p) - tilt(target)) > 0.29)
    return hint("Match the head tilt", "රූපයේ විදිහට හිස ඇල කරන්න");
  const turn = (a) => (a[0][0] - (a[1][0] + a[2][0]) / 2) / eyes(a);
  if (Math.abs(turn(p) - turn(target)) > 0.32)
    return hint("Turn your face like the photo", "රූපයේ විදිහට මුහුණ හරවන්න");
  for (const [indices, en, sin] of [
    [
      [5, 6],
      "Turn your shoulders like the photo",
      "රූපයේ විදිහට උරහිස් හරවන්න",
    ],
    [[11, 12], "Match the hip position", "ඉණේ පිහිටීම ගළපන්න"],
    [[9, 10, 7, 8], "Match the arm position", "අත් දෙක රූපයේ විදිහට තියාගන්න"],
    [
      [13, 14, 15, 16],
      "Match your stance and show your feet",
      "කකුල් දෙක රූපයේ විදිහට තියාගන්න",
    ],
  ]) {
    for (const i of indices) {
      if (!visible(target, i)) continue;
      if (!visible(p, i)) return hint(en, sin);
      const delta = (k) => p[i][k] - p[0][k] - (target[i][k] - target[0][k]);
      if (Math.hypot(delta(0), delta(1)) > (i <= 6 ? 0.155 : 0.135))
        return hint(en, sin);
    }
  }
  return null;
}

// Reset immediately on mismatch. Two successive aligned frames are required.
export function evaluateHold(target, data, previous, si) {
  const hint = comparePose(target, data, si);
  if (hint) return { hint, anchor: null, keep: false };
  const anchor = data.points[0];
  const keep = Boolean(
    previous &&
      Math.hypot(anchor[0] - previous[0], anchor[1] - previous[1]) < 0.045,
  );
  return { hint: null, anchor, keep };
}
