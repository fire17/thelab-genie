// Keep the population domain stable while the optical planes separate, reunite,
// or follow the pointer. A changing domain would reseed cells during motion.
export function layerTransform(width, height, indexDepth, separation, pointer = {x: 0, y: 0}) {
  const cx = width * (width < 650 ? .56 : .73);
  const cy = height * (width < 650 ? .66 : .50);
  const scale = 1 / (1 + indexDepth * .155);
  const shear = separation * .075;
  const b = -shear * indexDepth * .18;
  const c = -shear * indexDepth * .36;
  return {
    a: scale, b, c, d: scale,
    e: cx - indexDepth * (width < 650 ? 5 : 12) + pointer.x * indexDepth * 5 - scale * cx - c * cy,
    f: cy + indexDepth * 7 + pointer.y * indexDepth * 3 - b * cx - scale * cy,
  };
}

export function fieldGeometry(width, height, layerCount = 6) {
  const horizontalPadding = width * .25;
  const canvasWidth = width + horizontalPadding * 2;
  const corners = [[-horizontalPadding, 0], [width + horizontalPadding, 0],
    [-horizontalPadding, height], [width + horizontalPadding, height]];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  // Include the whole control range, not just the current depth: changing depth
  // must never move a spawn edge into the viewport or alter cell identities.
  for (let step = 0; step <= (layerCount - 1) * 4; step++) {
    for (const separation of [0, 1]) for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const m = layerTransform(width, height, step / 4, separation, {x, y});
      const determinant = m.a * m.d - m.b * m.c;
      for (const [screenX, screenY] of corners) {
        const dx = screenX - m.e, dy = screenY - m.f;
        const worldX = (m.d * dx - m.c * dy) / determinant;
        const worldY = (-m.b * dx + m.a * dy) / determinant;
        left = Math.min(left, worldX); right = Math.max(right, worldX);
        top = Math.min(top, worldY); bottom = Math.max(bottom, worldY);
      }
    }
  }
  // Keep every edge fade and a glyph's small drift outside the drawing surface.
  left = Math.floor(left - 64); right = Math.ceil(right + 64);
  top = Math.floor(top - 16); bottom = Math.ceil(bottom + 16);
  return {horizontalPadding, canvasWidth, bounds: {left, right, top, bottom,
    width: right - left, height: bottom - top}};
}
