/**
 * Browser-side image shrinking, run before every image upload.
 *
 * A 10 MB phone photo usually becomes a few hundred KB here, which makes the
 * upload faster and keeps Bunny Storage small. The server checks and
 * re-compresses again (it is the real guard), so this is about speed and
 * bandwidth, not security.
 */

/** Largest file a user may pick, before it is shrunk. */
export const MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024;

export const RASTER_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"] as const;

/** Longest edges per kind of image. Images are never scaled up. */
export const IMAGE_PRESETS = {
  /** Profile photos: shown small, square. */
  avatar: { maxWidth: 800, maxHeight: 800 },
  /** Course thumbnails: 16:9, shown up to full width. */
  thumbnail: { maxWidth: 1920, maxHeight: 1080 },
  /** Product and sample photos. */
  photo: { maxWidth: 1600, maxHeight: 1600 },
  /** Wide page images such as profile covers. */
  banner: { maxWidth: 1920, maxHeight: 1920 },
} as const;

export type ImageSize = { maxWidth: number; maxHeight: number };

export const loadImage = (file: Blob): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be read. Try a different file."));
    };
    img.src = url;
  });

export const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

/**
 * Encodes a canvas as WebP, or JPEG where the browser cannot write WebP.
 * `draw` paints the image; it is called again on a white background for JPEG,
 * so transparent areas don't turn black.
 */
export async function encodeCanvas(
  canvas: HTMLCanvasElement,
  draw: (context: CanvasRenderingContext2D, opaque: boolean) => void,
  quality = { webp: 0.82, jpeg: 0.85 }
): Promise<{ blob: Blob; extension: "webp" | "jpg" }> {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not process the image.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  draw(context, false);
  const webp = await canvasToBlob(canvas, "image/webp", quality.webp);
  if (webp && webp.type === "image/webp") return { blob: webp, extension: "webp" };

  context.clearRect(0, 0, canvas.width, canvas.height);
  draw(context, true);
  const jpeg = await canvasToBlob(canvas, "image/jpeg", quality.jpeg);
  if (!jpeg) throw new Error("Your browser could not process the image.");
  return { blob: jpeg, extension: "jpg" };
}

const baseName = (file: File, fallback: string) =>
  file.name.replace(/\.[^.]+$/, "").slice(0, 80) || fallback;

/**
 * Scales an image down to fit `size` and re-encodes it as WebP (JPEG
 * fallback). Returns the original file when it is not a JPEG/PNG/WebP (GIF,
 * SVG...) or when shrinking would not make it smaller.
 * Throws an Error with a message fit to show the user.
 */
export async function compressImage(file: File, size: ImageSize): Promise<File> {
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error(`The image is larger than ${MAX_IMAGE_INPUT_BYTES / 1024 / 1024} MB.`);
  }
  if (!(RASTER_IMAGE_TYPES as readonly string[]).includes(file.type)) return file;

  const img = await loadImage(file);
  const sourceWidth = img.naturalWidth;
  const sourceHeight = img.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("This image could not be read. Try a different file.");

  const scale = Math.min(1, size.maxWidth / sourceWidth, size.maxHeight / sourceHeight);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const { blob, extension } = await encodeCanvas(canvas, (context, opaque) => {
    if (opaque) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(img, 0, 0, width, height);
  });

  // Already small and well compressed: keep the original bytes.
  if (scale === 1 && blob.size >= file.size) return file;
  return new File([blob], `${baseName(file, "image")}.${extension}`, { type: blob.type });
}
