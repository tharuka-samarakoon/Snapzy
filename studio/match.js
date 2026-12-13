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
    return p[0][0] > target[0][0]
      ? hint("Shift toward frame left", "රාමුවේ වමට ටිකක් යන්න")
      : hint("Shift toward frame right", "රාමුවේ දකුණට ටිකක් යන්න");
  const dy = p[0][1] - target[0][1];
  if (Math.abs(dy) > 0.13)
    return dy > 0
      ? hint("Move higher in the frame", "රාමුවේ තව ටිකක් ඉහළට එන්න")
      : hint("Move lower in the frame", "රාමුවේ තව ටිකක් පහළට එන්න");
  const tilt = (a) => (a[1][1] - a[2][1]) / eyes(a);
  if (Math.abs(tilt(p) - tilt(target)) > 0.29)
    return tilt(p) > tilt(target)
      ? hint("Tilt your head toward frame left", "හිස රාමුවේ වමට ඇල කරන්න")
      : hint("Tilt your head toward frame right", "හිස රාමුවේ දකුණට ඇල කරන්න");
  const turn = (a) => (a[0][0] - (a[1][0] + a[2][0]) / 2) / eyes(a);
  if (Math.abs(turn(p) - turn(target)) > 0.32)
    return turn(p) > turn(target)
      ? hint("Turn your face toward frame left", "මුහුණ රාමුවේ වමට ටිකක් හරවන්න")
      : hint("Turn your face toward frame right", "මුහුණ රාමුවේ දකුණට ටිකක් හරවන්න");
  // Resolve one correction at a time, starting with the torso.
  for (const i of [5, 6, 11, 12, 9, 10, 7, 8, 13, 14, 15, 16]) {
    if (!visible(target, i)) continue;
    const group = Math.floor((i - 5) / 2);
    const [part, local] = [
      ["shoulder", "උරහිස"],
      ["elbow", "වැලමිට"],
      ["hand", "අත"],
      ["hip", "ඉණ"],
      ["knee", "දණහිස"],
      ["foot", "පාදය"],
    ][group];
    if (!visible(p, i)) {
      if (i >= 13)
        return hint(
          "Include your knees and feet in the frame",
          "දණහිස් සහ පාද පෙනෙන විදිහට රාමුව සකස් කරන්න",
        );
      return hint("Keep your " + part + " in view", local + " කැමරාවට පෙන්වන්න");
    }
    const delta = (k) => p[i][k] - p[0][k] - (target[i][k] - target[0][k]);
    const x = delta(0),
      y = delta(1);
    const tolerance = i <= 6 ? 0.135 : i >= 15 ? 0.085 : 0.105;
    if (Math.hypot(x, y) <= tolerance) continue;
    const left = p[i][0] < p[0][0];
    const dir =
      Math.abs(y) > Math.abs(x)
        ? y > 0
          ? ["up", "ඉහළට"]
          : ["down", "පහළට"]
        : x > 0
          ? ["left", "වමට"]
          : ["right", "දකුණට"];
    return hint(
      "Move the " +
        part +
        " on the " +
        (left ? "left" : "right") +
        " of the frame " +
        dir[0],
      "රාමුවේ " +
        (left ? "වම්" : "දකුණු") +
        " පැත්තේ " +
        local +
        " " +
        dir[1] +
        " ගන්න",
    );
  }
  return null;
}

export function evaluateHold(target, data, previous, si) {
  const hint = comparePose(target, data, si);
  if (hint) return { hint, anchor: null, keep: false };
  const anchor = data.points.map((p) => p?.slice(0, 2));
  const keep =
    !!previous &&
    [0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].every(
      (i) =>
        !visible(target, i) ||
        (previous[i] &&
          Math.hypot(
            anchor[i][0] - previous[i][0],
            anchor[i][1] - previous[i][1],
          ) < (i === 0 ? 0.045 : 0.07)),
    );
  return { hint: null, anchor, keep };
}
