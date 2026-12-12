import type { FieldErrors, FieldValues } from "react-hook-form";

/**
 * Turns book form problems into messages a person can act on. The book form
 * has fields with no visible input (files, coverImageUrl, authorProfileId,
 * status), so a validation error on one of them used to block the submit with
 * nothing on screen. Every failure path now goes through these helpers.
 */

const FIELD_LABELS: Record<string, string> = {
  title: "Book title",
  author: "Author",
  authorProfileId: "Author",
  coAuthorIds: "Additional authors",
  translator: "Translator",
  editor: "Editor",
  publisher: "Publisher",
  publishYear: "Publish year",
  ratings: "Ratings",
  description: "Description",
  purchaseCost: "Purchase cost",
  physicalRegularPrice: "Hardcover regular price",
  physicalSalePrice: "Hardcover sale price",
  digitalRegularPrice: "E-book regular price",
  digitalSalePrice: "E-book sale price",
  stock: "Stock",
  isbn: "ISBN",
  edition: "Edition",
  pages: "Pages",
  weight: "Weight",
  language: "Language",
  category: "Category",
  formats: "Formats",
  status: "Status",
  metaKeywords: "Meta keywords",
  metaDescription: "Meta description",
  coverImage: "Book cover",
  coverImageUrl: "Book cover",
  files: "Book files",
  previewPdf: "Preview PDF",
  ebookPdf: "E-book PDF",
};

export const MAX_BOOK_PDF_BYTES = 50 * 1024 * 1024;

const labelFor = (field: string) => FIELD_LABELS[field] ?? field;

function firstMessage(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const message = (error as { message?: unknown }).message;
  if (typeof message === "string" && message.trim()) return message;
  // Arrays and nested objects (e.g. files[0].url) keep their message deeper.
  for (const value of Object.values(error as Record<string, unknown>)) {
    if (value && typeof value === "object" && value !== error) {
      const nested = firstMessage(value);
      if (nested) return nested;
    }
  }
  return undefined;
}

/** One line per invalid field, e.g. "Book cover: Upload a cover image". */
export function summarizeFormErrors<T extends FieldValues>(errors: FieldErrors<T>): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const [field, error] of Object.entries(errors)) {
    const label = labelFor(field);
    const message = firstMessage(error) ?? "Check this field";
    const line = `${label}: ${message}`;
    if (seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
  }
  return lines;
}

type ApiIssue = { path?: unknown; message?: unknown };

/** The server's message plus any field-level validation issues it sent. */
export function describeApiFailure(
  response: { message?: string; errors?: unknown[] },
  fallback: string
): string[] {
  const lines: string[] = [];
  for (const issue of (response.errors ?? []) as ApiIssue[]) {
    if (!issue || typeof issue.message !== "string") continue;
    const path = Array.isArray(issue.path) ? issue.path.filter(p => p !== "body") : [];
    const field = typeof path[0] === "string" ? path[0] : "";
    lines.push(field ? `${labelFor(field)}: ${issue.message}` : issue.message);
  }
  const message = response.message?.trim();
  if (lines.length === 0) return [message || fallback];
  return [message && message !== "Validation failed" ? message : fallback, ...lines];
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function formatMegabytes(bytes: number): string {
  return `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`;
}
