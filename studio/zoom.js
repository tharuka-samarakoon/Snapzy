export const clampZoom = (z) =>
  Math.min(6, Math.max(1, Math.round(z * 100) / 100));
export function centeredCrop(w, h, z) {
  const width = Math.max(1, Math.floor(w / z)),
    height = Math.max(1, Math.floor(h / z));
  return {
    width,
    height,
    originX: Math.floor((w - width) / 2),
    originY: Math.floor((h - height) / 2),
  };
}
export function span(event) {
  const [a, b] = event.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}
