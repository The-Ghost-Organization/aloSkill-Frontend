/**
 * The one standard size for book covers.
 *
 * Covers are stored at a 2:3 (width:height) ratio, the proportion of a
 * 6 × 9 inch trade paperback. Uploads are checked and, when needed,
 * centre-cropped to 2:3 and scaled down in the browser before they are sent,
 * so every cover on the site has the same shape and a predictable file size.
 */
export const BOOK_COVER = {
  /** Width / height. */
  ratio: 2 / 3,
  ratioLabel: "2:3",
  /** Size the stored file is scaled down to (never scaled up). */
  width: 1200,
  height: 1800,
  /** Smallest upload accepted: below this the cover looks blurry on the book page. */
  minWidth: 600,
  minHeight: 900,
  /** Upload limit before processing. */
  maxBytes: 10 * 1024 * 1024,
  acceptedTypes: ["image/jpeg", "image/jpg", "image/png", "image/webp"] as const,
  accept: ".jpg,.jpeg,.png,.webp",
} as const;

/** Guidance text shown next to every cover upload. */
export const BOOK_COVER_GUIDANCE = `${BOOK_COVER.width} × ${BOOK_COVER.height} px (${BOOK_COVER.ratioLabel} portrait), JPG, PNG or WebP. Minimum ${BOOK_COVER.minWidth} × ${BOOK_COVER.minHeight} px. Other shapes are centre-cropped to ${BOOK_COVER.ratioLabel}.`;

export type PreparedBookCover = {
  file: File;
  width: number;
  height: number;
  /** True when the upload was not 2:3 and was cropped to fit. */
  cropped: boolean;
  originalWidth: number;
  originalHeight: number;
};

const RATIO_TOLERANCE = 0.01;

const loadImage = (file: File): Promise<HTMLImageElement> =>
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

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

/**
 * Validates a cover upload and returns a 2:3 WebP (JPEG where the browser
 * can't encode WebP) no larger than BOOK_COVER.width × BOOK_COVER.height.
 * Throws an Error with a message fit to show the admin.
 */
export async function prepareBookCover(file: File): Promise<PreparedBookCover> {
  if (!(BOOK_COVER.acceptedTypes as readonly string[]).includes(file.type)) {
    throw new Error("Only JPG, PNG and WebP images are supported.");
  }
  if (file.size > BOOK_COVER.maxBytes) {
    throw new Error(`The image is larger than ${BOOK_COVER.maxBytes / 1024 / 1024} MB.`);
  }

  const img = await loadImage(file);
  const sourceWidth = img.naturalWidth;
  const sourceHeight = img.naturalHeight;

  // Centre-crop to 2:3.
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;
  const currentRatio = sourceWidth / sourceHeight;
  if (currentRatio > BOOK_COVER.ratio) {
    cropWidth = Math.round(sourceHeight * BOOK_COVER.ratio);
  } else if (currentRatio < BOOK_COVER.ratio) {
    cropHeight = Math.round(sourceWidth / BOOK_COVER.ratio);
  }
  const cropped = Math.abs(currentRatio - BOOK_COVER.ratio) > RATIO_TOLERANCE;

  if (cropWidth < BOOK_COVER.minWidth || cropHeight < BOOK_COVER.minHeight) {
    throw new Error(
      `The image is too small (${sourceWidth} × ${sourceHeight} px). Use at least ${BOOK_COVER.minWidth} × ${BOOK_COVER.minHeight} px; ${BOOK_COVER.width} × ${BOOK_COVER.height} px is best.`
    );
  }

  const scale = Math.min(1, BOOK_COVER.width / cropWidth);
  const width = Math.round(cropWidth * scale);
  const height = Math.round(width / BOOK_COVER.ratio);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not process the image.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  // A white backdrop keeps transparent PNG covers from turning black as JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(
    img,
    Math.round((sourceWidth - cropWidth) / 2),
    Math.round((sourceHeight - cropHeight) / 2),
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height
  );

  let blob = await canvasToBlob(canvas, "image/webp", 0.88);
  let extension = "webp";
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
    extension = "jpg";
  }
  if (!blob) throw new Error("Your browser could not process the image.");

  const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "cover";
  return {
    file: new File([blob], `${baseName}.${extension}`, { type: blob.type }),
    width,
    height,
    cropped,
    originalWidth: sourceWidth,
    originalHeight: sourceHeight,
  };
}
