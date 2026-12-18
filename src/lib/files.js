const MAX_PDF_BYTES = 5 * 1024 * 1024;

const readAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not open the image. Please upload a JPG or PNG.'));
    img.src = src;
  });

/** Bounding box of the "ink" (non-light pixels) in an image, or null if it's blank. */
function inkBounds(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
  for (let y = 0; y < c.height; y += 1) {
    for (let x = 0; x < c.width; x += 1) {
      const i = (y * c.width + x) * 4;
      if (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 200) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  return { sx, sy, sw: Math.min(c.width, maxX + pad + 1) - sx, sh: Math.min(c.height, maxY + pad + 1) - sy };
}

/**
 * Downscale a photo so the PDF and the Drive upload stay small.
 * trim: crop away the blank paper around a signature so it sits neatly on the signature line.
 */
export async function prepareImage(file, { maxDim = 1600, type = 'image/jpeg', quality = 0.85, trim = false } = {}) {
  const img = await loadImage(await readAsDataURL(file));
  const crop = (trim && inkBounds(img)) || { sx: 0, sy: 0, sw: img.width, sh: img.height };
  const scale = Math.min(1, maxDim / Math.max(crop.sw, crop.sh));
  const width = Math.round(crop.sw * scale);
  const height = Math.round(crop.sh * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!trim) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
  if (trim) {
    // Make the paper transparent (fading out light-grey pixels) so only the ink shows on the invoice.
    const px = ctx.getImageData(0, 0, width, height);
    const d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (lum > 215) d[i + 3] = 0;
      else if (lum > 160) d[i + 3] = Math.round((d[i + 3] * (215 - lum)) / 55);
    }
    ctx.putImageData(px, 0, 0);
  }
  return { dataUrl: canvas.toDataURL(type, quality), mimeType: type, width, height, isImage: true };
}

/** Images are compressed; PDFs are passed through as-is (upload only, not embedded). */
export async function prepareAttachment(file, label = 'PDF') {
  if (file.type === 'application/pdf') {
    if (file.size > MAX_PDF_BYTES) throw new Error(`${label} must be under 5 MB`);
    return { dataUrl: await readAsDataURL(file), mimeType: 'application/pdf', isImage: false };
  }
  return prepareImage(file);
}
