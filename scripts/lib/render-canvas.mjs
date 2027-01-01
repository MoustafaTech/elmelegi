/**
 * The shared render canvas. Every product ships at W x H so cards and product
 * pages are the same size everywhere; a photo of another shape is fitted inside
 * and the gap is filled by clamping its outermost strip outward (see
 * clampedCanvas). Used by every armored import so the treatment is identical
 * whichever folder or supplier a door came from.
 */
import sharp from "sharp";

export const W = 1200, H = 1500, QUALITY = 82;
const EDGE_STRIP = 12, STRIP_BLUR = 14, CORNER_BLUR = 40, SHADE = 0.22;

/**
 * The canvas behind a fitted photo: each uncovered side is the photo's outermost
 * EDGE_STRIP pixels pulled out to the canvas edge, lightly blurred; corners come
 * from a heavy blur of the assembled frame; then an outward darkening from 0 at
 * the photo edge to SHADE at the canvas edge.
 */
export async function clampedCanvas(fitted, { left, top, width, height }) {
  const right = W - width - left;
  const bottom = H - height - top;
  const strip = (extract, size, at) =>
    sharp(fitted).extract(extract).resize(size.w, size.h, { fit: "fill" }).blur(STRIP_BLUR).png().toBuffer().then((input) => ({ input, ...at }));
  const layers = [];
  if (left > 0) layers.push(await strip({ left: 0, top: 0, width: EDGE_STRIP, height }, { w: left, h: height }, { left: 0, top }));
  if (right > 0) layers.push(await strip({ left: width - EDGE_STRIP, top: 0, width: EDGE_STRIP, height }, { w: right, h: height }, { left: left + width, top }));
  if (top > 0) layers.push(await strip({ left: 0, top: 0, width, height: EDGE_STRIP }, { w: width, h: top }, { left, top: 0 }));
  if (bottom > 0) layers.push(await strip({ left: 0, top: height - EDGE_STRIP, width, height: EDGE_STRIP }, { w: width, h: bottom }, { left, top: top + height }));
  const frame = await sharp({ create: { width: W, height: H, channels: 3, background: "#000" } }).composite(layers).png().toBuffer();
  const corners = await sharp(frame).blur(CORNER_BLUR).png().toBuffer();
  const grad = (id, a) => `<linearGradient id="${id}" ${a}><stop offset="0" stop-color="black" stop-opacity="${SHADE}"/><stop offset="1" stop-color="black" stop-opacity="0"/></linearGradient>`;
  const shade = Buffer.from(`<svg width="${W}" height="${H}"><defs>${grad("l", 'x1="0" x2="1"')}${grad("r", 'x1="1" x2="0"')}${grad("t", 'y1="0" y2="1"')}${grad("b", 'y1="1" y2="0"')}</defs>`
    + (left ? `<rect x="0" y="0" width="${left}" height="${H}" fill="url(#l)"/>` : "")
    + (right ? `<rect x="${left + width}" y="0" width="${right}" height="${H}" fill="url(#r)"/>` : "")
    + (top ? `<rect x="0" y="0" width="${W}" height="${top}" fill="url(#t)"/>` : "")
    + (bottom ? `<rect x="0" y="${top + height}" width="${W}" height="${bottom}" fill="url(#b)"/>` : "")
    + `</svg>`);
  return sharp(corners).composite([...layers, { input: shade, left: 0, top: 0 }]).png().toBuffer();
}

/**
 * Fit a source image onto the canvas and encode it. Returns the WebP bytes, the
 * placement of the untouched photo, and the source dimensions.
 */
export async function renderOnCanvas(bytes) {
  const meta = await sharp(bytes).metadata();
  const { data: fitted, info: fit } = await sharp(bytes)
    .resize(W, H, { fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const placement = { left: Math.round((W - fit.width) / 2), top: Math.round((H - fit.height) / 2), width: fit.width, height: fit.height };
  const { data: encoded, info } = await sharp(await clampedCanvas(fitted, placement))
    .composite([{ input: fitted, left: placement.left, top: placement.top }])
    .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  return { encoded, placement, sourceWidth: meta.width, sourceHeight: meta.height, width: info.width, height: info.height };
}
