export function coach({ points, brightness }, si) {
  const t = (a, b) => (si ? b : a);
  const has = (i) => points[i]?.[2] > 0.38;
  const raised = [
    [9, 5],
    [10, 6],
  ].some(([w, s]) => has(w) && has(s) && points[w][1] < points[s][1] - 0.13);
  let hint,
    pose = -1;
  if (brightness < 52)
    hint = t("Face a brighter light", "එළිය වැඩි පැත්තට හැරෙන්න");
  else if (brightness > 220)
    hint = t("Move into softer light", "අඩු එළියක් ඇති තැනකට යන්න");
  else if (!has(0) && !(has(5) && has(6)))
    hint = t("Step into the frame", "කැමරාව ඉදිරියට එන්න");
  else if (has(0) && Math.abs(points[0][0] - 0.5) > 0.26)
    hint = t("Move towards the center", "මැදට එන්න");
  else if (has(15) || has(16)) {
    pose = 1;
    hint = t("Put your weight on one leg", "එක කකුලකට බර දෙන්න");
  } else if (has(11) || has(12)) {
    pose = 0;
    hint = t("Turn and look back", "පැත්තට හැරිලා ආපහු බලන්න");
  } else {
    pose = 3;
    hint = t("Look into the lens and relax", "සැහැල්ලුවෙන් කැමරාව දිහා බලන්න");
  }
  return { pose, hint, raised };
}
