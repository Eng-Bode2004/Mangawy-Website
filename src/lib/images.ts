/** Why a picked file could not be used. */
export class PictureError extends Error {
  readonly reason: 'type' | 'heic' | 'big';
  constructor(reason: 'type' | 'heic' | 'big') {
    super(reason);
    this.reason = reason;
  }
}

const named = (file: File, ext: RegExp, type: RegExp) => ext.test(file.name) || type.test(file.type);
const isHeic = (f: File) => named(f, /\.(heic|heif)$/i, /^image\/hei[cf]/);

interface Drawable {
  source: CanvasImageSource;
  width: number;
  height: number;
  done: () => void;
}

/** Opens the picture the quick way, else the way a page shows one: some browsers and some files only manage the second. */
async function open(file: File): Promise<Drawable> {
  try {
    const b = await createImageBitmap(file);
    return { source: b, width: b.width, height: b.height, done: () => b.close() };
  } catch {
    const url = URL.createObjectURL(file);
    const done = () => URL.revokeObjectURL(url);
    const img = new Image();
    img.src = url;
    try {
      await new Promise((ok, no) => ((img.onload = ok), (img.onerror = no)));
      // An SVG without a size of its own says 0.
      if (!img.naturalWidth) throw new Error('no size');
    } catch {
      done();
      throw new PictureError(isHeic(file) ? 'heic' : 'type');
    }
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, done };
  }
}

function draw(p: Drawable, max: number) {
  const scale = Math.min(1, max / Math.max(p.width, p.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(p.width * scale));
  canvas.height = Math.max(1, Math.round(p.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no_canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(p.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Shrinks an uploaded picture to at most `max` px on its long side and
 * returns it as a WebP (or JPEG) data URL, small enough to keep in this browser.
 */
export async function shrinkImage(file: File, max = 720, quality = 0.82): Promise<string> {
  const picture = await open(file);
  try {
    const canvas = draw(picture, max);
    const webp = canvas.toDataURL('image/webp', quality);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
  } finally {
    picture.done();
  }
}

/** The server takes this much. */
const MAX_BYTES = 3 * 1024 * 1024;
const toBlob = (c: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, quality));

/** A picked picture made ready to send: at most 1600 px and 3 MB. A small GIF stays as it is, so it keeps moving. */
export async function preparePicture(file: File, max = 1600): Promise<Blob> {
  const asIs = file.size > 0 && file.size <= MAX_BYTES && /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  if (asIs && file.type === 'image/gif') return file;
  let picture: Drawable;
  try {
    picture = await open(file);
  } catch (e) {
    // This browser cannot open it (or is out of memory); the server checks what it really is.
    if (asIs) return file;
    throw e;
  }
  try {
    // Smaller each time: a big photo can be too much for a phone's memory, or still over the limit.
    for (const size of [max, 1200, 800]) {
      try {
        const canvas = draw(picture, Math.min(size, max));
        for (const type of ['image/webp', 'image/jpeg']) {
          const blob = await toBlob(canvas, type, 0.82);
          if (blob && blob.type === type && blob.size > 0 && blob.size <= MAX_BYTES) return blob;
        }
      } catch {
        // Next size.
      }
    }
  } finally {
    picture.done();
  }
  if (asIs) return file;
  throw new PictureError('big');
}
