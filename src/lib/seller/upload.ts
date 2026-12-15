import { apiClient } from "@/lib/api/client";
import { IMAGE_PRESETS, MAX_IMAGE_INPUT_BYTES, compressImage } from "@/lib/images/compressImage";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Pulls the https URL out of the upload response (the server returns the CDN URL). */
function urlFrom(payload: unknown): string {
  const obj = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  for (const value of [payload, obj["url"], obj["fileUrl"], obj["location"]]) {
    if (typeof value !== "string") continue;
    try {
      const url = new URL(value.replace(/^["']|["']$/g, ""));
      if (url.protocol === "https:") return url.href;
    } catch {
      // not a URL, try the next field
    }
  }
  throw new Error("The upload finished but no image link came back. Please try again.");
}

/**
 * Compresses an image in the browser and uploads it to the seller's own
 * storage folder (the server picks the folder, not the client).
 */
export async function uploadSellerImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error("Use JPG, PNG or WebP images up to 20 MB each.");
  }
  const data = new FormData();
  data.append("file", await compressImage(file, IMAGE_PRESETS.photo));
  const result = await apiClient.postFormData<unknown>("/seller/me/upload-image", data);
  if (!result.success) throw new Error(result.message || "Image upload failed.");
  return urlFrom(result.data);
}
