import { layerTransform } from './field-geometry.js';

// The numbered sheets belong to the hero, independently of the page-wide field.
export function drawLayerFrames(ctx, {
  width, height, pixelRatio, layerCount, depth, separation, pointer,
  brightness, fade, weights, palette, labels,
}) {
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (separation <= .01) return;

  const mobile = width < 650;
  const x = width * (mobile ? .08 : .43);
  const y = height * (mobile ? .43 : .12);
  const frameWidth = width * (mobile ? .83 : .5);
  const frameHeight = height * (mobile ? .42 : .72);
  const strokeAlpha = separation * .32;
  const labelAlpha = separation * .85;
  const edges = [
    [x, y, x + frameWidth, y],
    [x + frameWidth, y, x + frameWidth, y + frameHeight],
    [x + frameWidth, y + frameHeight, x, y + frameHeight],
    [x, y + frameHeight, x, y],
  ];

  // Preserve the original canvas stacking order: step 06 first, step 01 on top.
  for (let index = layerCount - 1; index >= 0; index--) {
    const m = layerTransform(width, height, index * depth, separation, pointer);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    const layerOpacity = weights[index] * brightness * 2.3 * fade;
    const color = palette[index % 3];
    if (strokeAlpha >= .003) {
      ctx.globalAlpha = Math.min(1, Math.max(0, strokeAlpha * layerOpacity));
      ctx.strokeStyle = color;
      ctx.lineWidth = .65;
      for (const [x1, y1, x2, y2] of edges) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    if (labelAlpha >= .004) {
      ctx.globalAlpha = Math.min(1, Math.max(0, labelAlpha * layerOpacity));
      ctx.fillStyle = color;
      ctx.font = '8px "Genie Mono", monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`step ${String(index + 1).padStart(2, '0')} / ${labels[index]}`, x + 12, y + 17);
    }
  }
}
