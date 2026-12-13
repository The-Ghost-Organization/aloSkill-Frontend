"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Building,
  Calendar,
  DollarSign,
  Eye,
  FileText,
  Hash,
  ImageIcon,
  Info,
  Languages,
  Loader,
  PenTool,
  Save,
  Star,
  Tag,
  Upload,
  User,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { Controller, type FieldErrors, useForm } from "react-hook-form";
import * as z from "zod";
import { BOOK_COVER, BOOK_COVER_GUIDANCE, prepareBookCover } from "@/lib/books/bookCover";
import {
  MAX_BOOK_PDF_BYTES,
  describeApiFailure,
  errorMessage,
  formatMegabytes,
  summarizeFormErrors,
} from "@/lib/books/bookFormErrors";
import { apiClient } from "../../../../../../lib/api/client";
import { useSessionContext } from "../../../../../contexts/SessionContext";
import { type BookEditData } from "../books.types";
import CoAuthorPicker, { type AuthorOption, MAX_CO_AUTHORS } from "../CoAuthorPicker";

const PdfPreviewModal = dynamic(() => import("./PdfPreviewModal.tsx"), {
  ssr: false,
});

function extractBunnyUrl(payload: unknown): string {
  const candidates: unknown[] = [payload];

  if (payload && typeof payload === "object") {
    const value = payload as Record<string, unknown>;
    candidates.push(value["url"], value["fileUrl"], value["location"], value["data"]);

    if (value["data"] && typeof value["data"] === "object") {
      const nested = value["data"] as Record<string, unknown>;
      candidates.push(nested["url"], nested["fileUrl"], nested["location"]);
    }
  }

  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;

    let normalized = candidate.trim().replace(/^["']|["']$/g, "");
    if (!normalized) continue;

    if (normalized.startsWith("//")) {
      normalized = `https:${normalized}`;
    } else if (/^[\w.-]+\.b-cdn\.net\//i.test(normalized)) {
      normalized = `https://${normalized}`;
    }

    try {
      const url = new URL(normalized);
      if (url.protocol === "https:") return url.href;
    } catch {
      // Try the next supported response shape.
    }
  }

  throw new Error("Bunny upload succeeded, but the server did not return a valid HTTPS CDN URL.");
}

const bookSchema = z
  .object({
    title: z
      .string()
      .min(1, "Book title is required")
      .regex(/^[^<>]*$/, "Title must not contain any opening or closing HTML tags"),
    author: z
      .string()
      .min(1, "Author name is required")
      .regex(/^[^<>]*$/, "Author name must not contain any opening or closing HTML tags"),
    authorProfileId: z.uuid("Select an author profile"),
    coAuthorIds: z
      .array(z.uuid())
      .max(MAX_CO_AUTHORS, `At most ${MAX_CO_AUTHORS} additional authors`),
    translator: z
      .string()
      .regex(/^[^<>]*$/, "Translator name must not contain any opening or closing HTML tags")
      .optional(),
    editor: z
      .string()
      .regex(/^[^<>]*$/, "Editor name must not contain any opening or closing HTML tags")
      .optional(),
    publisher: z
      .string()
      .min(1, "Publisher is required")
      .regex(/^[^<>]*$/, "Publisher name must not contain any opening or closing HTML tags"),
    publishYear: z
      .string()
      .min(1, "Publish year is required")
      .regex(/^\d{4}$/, "Must be a valid 4-digit year (e.g., 2024)")
      .refine(val => {
        const year = parseInt(val, 10);
        const currentYear = new Date().getFullYear();
        return year >= 1000 && year <= currentYear + 1;
      }, "Year must be between 1000 and next year"),
    ratings: z
      .string()
      .min(1, "Ratings is required")
      .max(5, "Ratings cannot exceed 5")
      .regex(/^[^<>]*$/, "Ratings must not contain any opening or closing HTML tags"),
    description: z
      .string()
      .min(10, "Description must be at least 10 characters")
      .regex(/^[^<>]*$/, "Description must not contain any opening or closing HTML tags"),

    purchaseCost: z.coerce.number().min(0, "Purchase Cost cannot be negative").optional(),
    physicalRegularPrice: z.coerce
      .number()
      .min(0, "Physical Regular Price cannot be negative")
      .optional(),
    physicalSalePrice: z.coerce
      .number()
      .min(0, "Physical Sale Price cannot be negative")
      .optional(),
    digitalRegularPrice: z.coerce
      .number()
      .min(0, "Digital Regular Price cannot be negative")
      .optional(),
    digitalSalePrice: z.coerce.number().min(0, "Digital Sale Price cannot be negative").optional(),
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").optional(),

    isbn: z
      .string()
      .regex(/^[^<>]*$/, "ISBN must not contain any opening or closing HTML tags")
      .optional(),
    edition: z
      .string()
      .regex(/^[^<>]*$/, "Edition must not contain any opening or closing HTML tags")
      .optional(),
    pages: z.coerce
      .number()
      .int()
      .positive("Pages must not contain any negative numbers")
      .min(1, "Pages is required"),
    weight: z.coerce.number().positive("Weight must not contain any negative numbers").optional(),
    language: z.string().min(1, "Language is required"),

    category: z.string().min(1, "Category is required"),
    formats: z.array(z.string()).min(1, "Select at least one format"),
    status: z.enum(["PENDING", "DRAFT"]).default("PENDING"),

    metaKeywords: z
      .string()
      .regex(/^[^<>]*$/, "Objectives must not contain any opening or closing HTML tags")
      .optional(),
    metaDescription: z
      .string()
      .regex(/^[^<>]*$/, "Meta description must not contain any opening or closing HTML tags")
      .optional(),
    coverImageUrl: z.url({ error: "Upload a book cover" }),
    files: z.array(
      z.object({
        name: z
          .string()
          .regex(/^[^<>]*$/, "File names must not contain any opening or closing HTML tags"),
        url: z.url("File url must be a valid URL"),
        fileType: z.enum(["PREVIEW", "EBOOK"]),
      })
    ),
    coverImage: z.union(
      [
        z.url("Cover image must be a valid URL"),
        z.custom<File>(v => v instanceof File, "Cover image must be a File"),
      ],
      { error: "Upload a book cover" }
    ),
    previewPdf: z
      .union([
        z.url("Preview PDF must be a valid URL"),
        z.custom<File>(v => v instanceof File, "Preview PDF must be a File"),
      ])
      .optional(),
    ebookPdf: z
      .union([
        z.url("E-Book PDF must be a valid URL"),
        z.custom<File>(v => v instanceof File, "E-Book PDF must be a File"),
      ])
      .optional(),
  })
  .refine(
    data => {
      if (data.formats.includes("E-Book") && !data.ebookPdf) {
        return false;
      }
      return true;
    },
    {
      message: "EbookPdf is required when E-Book format is selected",
      path: ["ebookPdf"],
    }
  )
  .refine(
    data => {
      if (data.formats.includes("Hardcover") && !data.physicalRegularPrice) {
        return false;
      }
      return true;
    },
    {
      message: "Physical Prices are required when Hardcover format is selected",
      path: ["physicalRegularPrice"],
    }
  )
  .refine(
    data => {
      if (data.formats.includes("E-Book") && !data.digitalRegularPrice) {
        return false;
      }
      return true;
    },
    {
      message: "Digital Prices are required when E-Book format is selected",
      path: ["digitalRegularPrice"],
    }
  )
  .refine(
    data => {
      if (data.physicalSalePrice && data.physicalRegularPrice) {
        if (data.physicalRegularPrice < data.physicalSalePrice) {
          return false;
        }
        return true;
      }
      return true;
    },
    {
      message: "HardCover Selling price cannot be higher than regular price",
      path: ["physicalSalePrice"],
    }
  )
  .refine(
    data => {
      if (data.formats.includes("E-Book")) {
        if (data.digitalSalePrice && data.digitalRegularPrice) {
          if (data.digitalRegularPrice < data.digitalSalePrice) {
            return false;
          }
          return true;
        }
      }
      return true;
    },
    {
      message: "Ebook Selling price cannot be higher than regular price",
      path: ["digitalSalePrice"],
    }
  );

type BookFormValues = z.input<typeof bookSchema>;
type PdfField = "previewPdf" | "ebookPdf";

// ─── MAIN COMPONENT ────────────────────────────────────────────────
export default function AddBookPage() {
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [coverNote, setCoverNote] = useState<string | null>(null);
  const [imageUploadError, setImageUploadError] = useState<string>("");
  // Kept per field so an e-book upload error shows under the e-book box.
  const [fileUploadErrors, setFileUploadErrors] = useState<Partial<Record<PdfField, string>>>({});
  const [fileLoading, setFileLoading] = useState<PdfField | null>(null);
  const [loadEditDataError, setLoadEditDataError] = useState<string>("");
  const [imageUploadLoading, setImageUploadLoading] = useState<boolean>(false);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);
  const [removeError, setRemoveError] = useState<string>("");
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [authors, setAuthors] = useState<
    { id: string; name: string; slug: string; instructorProfileId?: string | null }[]
  >([]);
  // Approved instructors without an author profile yet; picking one creates it.
  const [instructorMatches, setInstructorMatches] = useState<{ id: string; displayName: string }[]>(
    []
  );
  const [linkingInstructor, setLinkingInstructor] = useState(false);
  const [authorSearch, setAuthorSearch] = useState("");
  const [authorResultsOpen, setAuthorResultsOpen] = useState(false);
  const [authorsLoading, setAuthorsLoading] = useState(false);
  const [authorSearchError, setAuthorSearchError] = useState("");
  const [coAuthors, setCoAuthors] = useState<AuthorOption[]>([]);
  const [uploadedPdfPreview, setUploadedPdfPreview] = useState<string | null>(null);
  const [uploadedEbookPreview, setUploadedEbookPdf] = useState<string | null>(null);

  const { user } = useSessionContext();
  const router = useRouter();
  const querydata = useSearchParams();
  const editBookId = querydata.get("editBookid");
  const [editLoading, setEditLoading] = useState(Boolean(editBookId));
  const [loadedStatus, setLoadedStatus] = useState<string | null>(null);
  // Set by the Publish button: save as a draft first, then publish it.
  const publishAfterSave = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BookFormValues>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      coAuthorIds: [],
      formats: ["Hardcover"],
      stock: 0,
      // Hardcover-only books with no preview send no files; without this
      // default the hidden "files" field failed validation silently.
      files: [],
      status: "PENDING",
    },
  });

  useEffect(() => {
    const getReferenceData = async () => {
      const categoryResponse =
        await apiClient.get<{ id: string; name: string }[]>("/book/categories");
      if (categoryResponse.success && categoryResponse.data) {
        setCategories(categoryResponse.data);
      }
    };
    void getReferenceData();
  }, []);

  useEffect(() => {
    if (!authorResultsOpen) return;
    let active = true;
    const timeout = window.setTimeout(async () => {
      setAuthorsLoading(true);
      setAuthorSearchError("");
      try {
        const query = authorSearch.trim();
        const [response, candidates] = await Promise.all([
          apiClient.get<
            { id: string; name: string; slug: string; instructorProfileId?: string | null }[]
          >(`/book/authors?search=${encodeURIComponent(query)}`),
          apiClient.get<{ id: string; displayName: string }[]>("/book/admin/author-candidates"),
        ]);
        if (!active) return;
        if (!response.success || !response.data) throw new Error("Unable to search authors");
        setAuthors(response.data);
        const needle = query.toLocaleLowerCase();
        setInstructorMatches(
          (candidates.success && candidates.data ? candidates.data : [])
            .filter(item => !needle || item.displayName.toLocaleLowerCase().includes(needle))
            .slice(0, 8)
        );
      } catch {
        if (active) {
          setAuthors([]);
          setInstructorMatches([]);
          setAuthorSearchError("Unable to search authors. Please try again.");
        }
      } finally {
        if (active) setAuthorsLoading(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [authorSearch, authorResultsOpen]);

  useEffect(() => {
    if (!editBookId) return;
    let active = true;
    setEditLoading(true);
    setLoadEditDataError("");
    const fetchBookData = async () => {
      try {
        const response = await apiClient.get<BookEditData>(
          `/book/admin/books/edit?bookId=${editBookId}`
        );

        if (!active) return;
        if (response.success && response.data) {
          const book = response.data;
          setLoadedStatus(book.status ?? null);
          setValue("title", book.title);
          setValue("author", book.author);
          setAuthorSearch(book.author);
          if (book.authorProfileId) setValue("authorProfileId", book.authorProfileId);
          const loadedCoAuthors = book.coAuthors ?? [];
          setCoAuthors(loadedCoAuthors);
          setValue(
            "coAuthorIds",
            loadedCoAuthors.map(author => author.id)
          );
          setValue("translator", book.translator || "");
          setValue("editor", book.editor || "");
          setValue("publisher", book.publisher);
          setValue("publishYear", String(book.publishYear));
          setValue("ratings", String(book.ratings));
          setValue("description", book.description);
          setValue("purchaseCost", book.purchaseCost);
          setValue("physicalRegularPrice", book.physicalRegularPrice);
          setValue("physicalSalePrice", book.physicalSalePrice);
          setValue("digitalRegularPrice", book.digitalRegularPrice);
          setValue("digitalSalePrice", book.digitalSalePrice);
          setValue("stock", book.stock);
          setValue("isbn", book.isbn || "");
          setValue("edition", book.edition || "");
          setValue("pages", book.pages || undefined);
          setValue("weight", book.weight || undefined);
          setValue("language", book.language);
          setValue("category", book.category?.name || "");
          setValue(
            "formats",
            book.formats.map(f => (f === "HARDCOVER" ? "Hardcover" : "E-Book"))
          );
          setValue("metaKeywords", book.metaKeywords || "");
          setValue("metaDescription", book.metaDescription || "");
          setValue("coverImageUrl", book.coverImage);
          setValue("coverImage", book.coverImage as unknown as File);
          setCoverPreview(book.coverImage);
          const files = book.files || [];
          setValue(
            "files",
            files.map(f => ({
              name: f.name,
              url: f.url,
              fileType: f.fileType as "PREVIEW" | "EBOOK",
            }))
          );
          const previewFile = files.find((f: any) => f.fileType === "PREVIEW");
          if (previewFile) {
            setValue("previewPdf", previewFile.url as unknown as File);
            setPdfPreviewUrl(encodeURI(previewFile.url));
            setUploadedPdfPreview(previewFile.name);
          }
          const ebookFile = files.find((f: any) => f.fileType === "EBOOK");
          if (ebookFile) {
            setValue("ebookPdf", ebookFile.url as unknown as File);
            setUploadedEbookPdf(ebookFile.name);
          }
        } else {
          setLoadEditDataError("Failed to load book data. Please try again.");
        }
      } catch {
        if (active) setLoadEditDataError("Failed to load book data. Please try again.");
      } finally {
        if (active) setEditLoading(false);
      }
    };
    void fetchBookData();
    return () => {
      active = false;
    };
  }, [editBookId, setValue]);

  const selectedFormats = watch("formats");
  const isEbookSelected = selectedFormats.includes("E-Book");
  const isHardCoverSelected = selectedFormats.includes("Hardcover");
  const uploadedCover = watch("coverImage");
  const uploadedPreviewPdf = watch("previewPdf");
  const uploadedEbookPdf = watch("ebookPdf");

  // ─── HANDLERS ────────────────────────────────────────────────────

  const setFileUploadError = (field: PdfField, message: string) =>
    setFileUploadErrors(current => ({ ...current, [field]: message }));

  const uploadFileToBunny = async (
    file: File,
    field: PdfField
  ): Promise<{ name: string; url: string }> => {
    setFileLoading(field);
    setFileUploadError(field, "");

    if (!user?.email) {
      setFileUploadError(field, "Your session has expired. Please sign in again.");
      setFileLoading(null);
      return { name: "", url: "" };
    }

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await apiClient.postFormData<string>(
        "/course/instructor-file-upload?folder=books/pdfs",
        formData
      );

      if (!response.success || !response.data) {
        setFileUploadError(
          field,
          response.message || "The PDF could not be uploaded. Please try again."
        );
        return { name: "", url: "" };
      }

      return {
        name: file.name,
        url: extractBunnyUrl(response.data),
      };
    } catch (error: unknown) {
      setFileUploadError(
        field,
        errorMessage(error, "The PDF could not be uploaded. Please try again.")
      );
      return { name: "", url: "" };
    } finally {
      setFileLoading(null);
    }
  };

  const uploadImageToBunny = async (file: File): Promise<{ url: string }> => {
    setImageUploadLoading(true);
    setImageUploadError("");
    if (!user?.email) {
      setImageUploadError("Your session has expired. Please sign in again.");
      setImageUploadLoading(false);
      return { url: "" };
    }

    try {
      setImageUploadError("");
      const formData = new FormData();
      formData.append("file", file);

      const response = await apiClient.postFormData<string>(
        "/course/instructor-file-upload?folder=books/covers",
        formData
      );

      if (!response.success || !response.data) {
        setImageUploadError(
          response.message || "The cover could not be uploaded. Try a different image or try again."
        );
        return { url: "" };
      }

      return {
        url: extractBunnyUrl(response.data),
      };
    } catch (error: unknown) {
      setImageUploadError(
        errorMessage(error, "The cover could not be uploaded. Try a different image or try again.")
      );
      return { url: "" };
    } finally {
      setImageUploadLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    // Let the same file be picked again after an error.
    input.value = "";
    setImageError(null);
    setCoverNote(null);
    if (!file) return;

    let prepared;
    try {
      prepared = await prepareBookCover(file);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "This image could not be used.");
      return;
    }

    const uploadedImage = await uploadImageToBunny(prepared.file);
    if (uploadedImage.url === "") return;

    if (coverPreview?.startsWith("blob:")) URL.revokeObjectURL(coverPreview);
    setValue("coverImageUrl", uploadedImage.url, { shouldDirty: true, shouldValidate: true });
    setCoverPreview(URL.createObjectURL(prepared.file));
    setValue("coverImage", prepared.file);
    void trigger(["coverImage", "coverImageUrl"]);
    setCoverNote(
      prepared.cropped
        ? `Your image (${prepared.originalWidth} × ${prepared.originalHeight} px) was centre-cropped to ${BOOK_COVER.ratioLabel}. Remove it and upload a ${BOOK_COVER.ratioLabel} image if the crop cut something off.`
        : null
    );
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: PdfField) => {
    const input = e.target;
    const file = input.files?.[0];
    // Let the same file be picked again after an error.
    input.value = "";
    if (!file) return;
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      setFileUploadError(field, "Please choose a PDF file.");
      return;
    }
    if (file.size > MAX_BOOK_PDF_BYTES) {
      setFileUploadError(
        field,
        `This PDF is ${formatMegabytes(file.size)}. PDFs must be ${formatMegabytes(MAX_BOOK_PDF_BYTES)} or smaller.`
      );
      return;
    }

    const uploadedResult = await uploadFileToBunny(file, field);
    if (uploadedResult.url === "") return;

    const currentFileType = field === "previewPdf" ? "PREVIEW" : "EBOOK";
    const fileItem = {
      name: uploadedResult.name,
      url: uploadedResult.url,
      fileType: currentFileType,
    } as const;
    const currentFiles = watch("files") || [];
    const filteredFiles = currentFiles.filter(item => item.fileType !== currentFileType);

    setValue("files", [...filteredFiles, fileItem], { shouldValidate: true });
    setValue(field, file);
    void trigger(field);

    if (field === "previewPdf") {
      setPdfPreviewUrl(URL.createObjectURL(file));
    }
  };

  const removeFile = async (field: "coverImage" | PdfField) => {
    setRemoveError("");
    const removeFailed = (message?: string) =>
      setRemoveError(message || "The file could not be removed. Please try again.");
    // setValue(field, undefined as any);
    if (field === "coverImage") {
      const deletedResult = await apiClient.delete("/course/delete-file", {
        fileUrl: watch("coverImageUrl"),
      });
      if (!deletedResult.success) {
        removeFailed(deletedResult.message);
        return;
      }
      if (coverPreview?.startsWith("blob:")) URL.revokeObjectURL(coverPreview);
      setValue("coverImage", undefined as any);
      setValue("coverImageUrl", undefined as any);
      setCoverPreview(null);
      setCoverNote(null);
      setImageError(null);
      setImageUploadError("");
      return;
    }

    const currentFileType = field === "previewPdf" ? "PREVIEW" : "EBOOK";
    const currentFiles = watch("files") || [];
    const filteredFiles = currentFiles.filter(item => item.fileType !== currentFileType);

    if (field === "previewPdf") {
      const deletedResult = await apiClient.delete("/course/delete-file", {
        fileUrl: currentFiles.find(f => f.fileType === "PREVIEW")?.url || "",
      });
      if (!deletedResult.success) {
        removeFailed(deletedResult.message);
        return;
      }
      setValue("files", [...filteredFiles]);
      setValue("previewPdf", undefined as any);
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
      setFileUploadError(field, "");
    }

    if (field === "ebookPdf") {
      const deletedResult = await apiClient.delete("/course/delete-file", {
        fileUrl: currentFiles.find(f => f.fileType === "EBOOK")?.url || "",
      });
      if (!deletedResult.success) {
        removeFailed(deletedResult.message);
        return;
      }
      setValue("files", [...filteredFiles]);
      setValue("ebookPdf", undefined as any);
      setFileUploadError(field, "");
    }
  };

  const handleEbookFormatChange = async (format: string[]) => {
    if (!format.includes("E-Book") && !watch("formats")?.includes("E-Book")) {
      const value = watch("files") || [];
      const ebookValue = value.find(b => b.fileType === "EBOOK")?.url;
      if (!ebookValue || ebookValue !== "") {
        await apiClient.delete("/course/delete-file", {
          fileUrl: ebookValue,
        });
      }
      setValue("ebookPdf", undefined as any);
      trigger("ebookPdf");
      const filteredFiles = value.filter(item => item.fileType !== "EBOOK");
      setValue("files", [...filteredFiles]);
    }
  };

  const updateCoAuthors = (next: AuthorOption[]) => {
    setCoAuthors(next);
    setValue(
      "coAuthorIds",
      next.map(author => author.id),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const errorSummaryRef = useRef<HTMLDivElement>(null);

  // Every failed save lists its reasons above the form and scrolls to them.
  const showSubmitErrors = (lines: string[]) => {
    setSubmitErrors(lines);
    requestAnimationFrame(() => {
      errorSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      errorSummaryRef.current?.focus({ preventScroll: true });
    });
  };

  const onInvalid = (formErrors: FieldErrors<BookFormValues>) => {
    const lines = summarizeFormErrors(formErrors);
    showSubmitErrors(
      lines.length > 0 ? lines : ["Some fields need attention. Check the form and try again."]
    );
  };

  const onSubmit = async (data: BookFormValues) => {
    setSubmitErrors([]);
    const publish = publishAfterSave.current;
    publishAfterSave.current = false;
    if (fileLoading || imageUploadLoading) {
      showSubmitErrors(["Wait for the file upload to finish, then save again."]);
      return;
    }
    const { ebookPdf, previewPdf, coverImage, ...rest } = data;
    const payload = {
      ...rest,
      files: rest.files ?? [],
      // Publishing saves a draft first, then moves it into the store.
      status: publish ? ("DRAFT" as const) : rest.status,
    };
    try {
      const saved = editBookId
        ? await apiClient.put<string | { id: string }>(
            `/book/update-book?bookId=${editBookId}`,
            payload
          )
        : await apiClient.post<string | { id: string }>("/book/upload-book", payload);
      if (!saved.success) {
        showSubmitErrors(
          describeApiFailure(
            saved,
            editBookId
              ? "Failed to update the book. Please try again."
              : "Failed to upload the book. Please try again."
          )
        );
        return;
      }
      const savedId =
        (typeof saved.data === "string" ? saved.data : saved.data?.id) || editBookId || "";

      if (publish) {
        const published = await apiClient.patch<{ id: string }>(
          `/book/admin/books/${encodeURIComponent(savedId)}/publish`,
          {}
        );
        if (!published.success) {
          showSubmitErrors([
            "The book was saved as a draft but could not be published.",
            published.message || "Please try again from the Draft books list.",
          ]);
          if (!editBookId && savedId) {
            router.replace(`/dashboard/admin/books/upload-books?editBookid=${savedId}`);
          }
          return;
        }
        alert("Book published. It is now in the store.");
      } else if (payload.status === "DRAFT") {
        alert("Draft saved. You can find it under Draft books on the Books page.");
      } else {
        alert(editBookId ? "Book successfully updated!" : "Book saved and sent to Approvals.");
      }
      router.push("/dashboard/admin/books");
    } catch (error) {
      showSubmitErrors([
        errorMessage(error, "Something went wrong while saving the book. Please try again."),
      ]);
    }
  };

  // "Save Draft" used to be a button with no handler, so clicking it did nothing.
  const submitWithStatus = (status: "PENDING" | "DRAFT", publish = false) => {
    publishAfterSave.current = publish;
    setValue("status", status);
    void handleSubmit(onSubmit, (formErrors: FieldErrors<BookFormValues>) => {
      publishAfterSave.current = false;
      onInvalid(formErrors);
    })();
  };
  // New books and drafts get Save Draft + Publish; other books keep Update.
  const showDraftActions = !editBookId || loadedStatus === "DRAFT";

  if (editBookId && editLoading) {
    return (
      <div
        className='flex min-h-[60vh] flex-col items-center justify-center gap-4 text-slate-300'
        role='status'
        aria-live='polite'
      >
        <Loader
          size={32}
          className='animate-spin text-orange-500'
        />
        <p className='text-sm font-medium'>Loading book details…</p>
      </div>
    );
  }

  if (editBookId && loadEditDataError) {
    return (
      <div
        className='flex min-h-[60vh] flex-col items-center justify-center gap-4 text-slate-300'
        role='alert'
      >
        <AlertCircle
          size={32}
          className='text-red-400'
        />
        <p>{loadEditDataError}</p>
        <Link
          href='/dashboard/admin/books'
          className='rounded bg-orange-500 px-4 py-2 text-sm font-semibold text-white'
        >
          Back to books
        </Link>
      </div>
    );
  }

  return (
    <div className='text-white font-sans'>
      {/* Sticky Top Bar */}
      <header className='sticky top-0 z-30 bg-[#070F1D] border-b border-white/5'>
        <div className='px-7 h-16 flex items-center justify-between'>
          <div className='flex items-center gap-3'>
            <Link
              href='/dashboard/admin/books'
              className='p-2 rounded text-soft hover:text-white hover:bg-white/5 transition-all'
            >
              <ArrowLeft size={20} />
            </Link>
            <div className='flex items-center gap-2 text-sm'>
              <span className='text-soft'>Books</span>
              <span className='text-soft'>/</span>
              <span className='text-white font-medium'>Add New</span>
            </div>
          </div>

          {(submitErrors.length > 0 || removeError || loadEditDataError) && (
            <div className='flex items-center gap-2 text-sm text-red-500 bg-red-500/10 border border-red-500/20 rounded px-3 py-1'>
              <AlertCircle size={15} />
              <span>
                {submitErrors.length > 0
                  ? "Book not saved. See the problems below."
                  : removeError || loadEditDataError}
              </span>
            </div>
          )}

          <div className='flex items-center gap-3'>
            {showDraftActions ? (
              <>
                <button
                  type='button'
                  onClick={() => submitWithStatus("DRAFT")}
                  disabled={isSubmitting}
                  className='px-4 py-2 text-sm font-medium text-soft border border-white/10 rounded hover:bg-white/5 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer'
                >
                  Save Draft
                </button>
                <button
                  type='button'
                  onClick={() => submitWithStatus("DRAFT", true)}
                  disabled={isSubmitting}
                  className='flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded bg-linear-to-r from-orange to-orange-dark hover:from-orange-dark hover:to-orange shadow shadow-orange/20 transition-colors duration-500 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer'
                >
                  {isSubmitting ? (
                    <span className='animate-pulse'>Saving...</span>
                  ) : (
                    <>
                      <Save size={15} />
                      Publish Book
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                type='button'
                onClick={() => submitWithStatus("PENDING")}
                disabled={isSubmitting}
                className='flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded bg-linear-to-r from-orange to-orange-dark hover:from-orange-dark hover:to-orange shadow shadow-orange/20 transition-colors duration-500 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer'
              >
                {isSubmitting ? (
                  <span className='animate-pulse'>Updating...</span>
                ) : (
                  <>
                    <Save size={15} />
                    Update Book
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className='p-7 animate-slide-up'>
        <div className='mb-7'>
          <div className='inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-3 py-1 mb-3'>
            <BookOpen size={11} />
            {loadedStatus === "DRAFT" ? "Draft" : editBookId ? "Edit Entry" : "New Entry"}
          </div>
          <h1 className='text-3xl font-bold tracking-tight'>
            {loadedStatus === "DRAFT"
              ? "Edit Draft Book"
              : editBookId
                ? "Edit Book"
                : "Add New Book"}
          </h1>
          <p className='text-soft text-sm mt-1'>
            Fill in the details to list a new product in the store.
          </p>
        </div>

        {(submitErrors.length > 0 || removeError) && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role='alert'
            className='mb-6 rounded border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 outline-none'
          >
            <div className='flex items-center gap-2 font-semibold'>
              <AlertCircle size={16} />
              {submitErrors.length > 0 ? "The book was not saved" : "Could not remove the file"}
            </div>
            <ul className='mt-2 list-disc space-y-1 pl-6'>
              {(submitErrors.length > 0 ? submitErrors : [removeError]).map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit, onInvalid)}
          className='grid grid-cols-1 lg:grid-cols-3 gap-6'
        >
          {/* ── LEFT COLUMN ── */}
          <div className='lg:col-span-2 space-y-6'>
            {/* General Information */}
            <Card
              icon={
                <Info
                  size={15}
                  className='text-indigo-400'
                />
              }
              iconBg='bg-indigo-500/10'
              title='General Information'
            >
              <div className='space-y-4'>
                <Field
                  label='Book Title *'
                  error={errors.title?.message}
                >
                  <input
                    {...register("title")}
                    type='text'
                    className={getInputClass(!!errors.title)}
                    placeholder='e.g. উদ্দেশ্যহীন আর কত দিন?'
                  />
                </Field>

                <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                  <Field
                    label='Main Author *'
                    error={errors.authorProfileId?.message || errors.author?.message}
                  >
                    <div className='relative'>
                      <input
                        type='text'
                        role='combobox'
                        aria-expanded={authorResultsOpen}
                        aria-controls='author-search-results'
                        aria-autocomplete='list'
                        autoComplete='off'
                        value={authorSearch}
                        onFocus={() => setAuthorResultsOpen(true)}
                        onBlur={() => window.setTimeout(() => setAuthorResultsOpen(false), 150)}
                        onChange={event => {
                          setAuthorSearch(event.target.value);
                          setValue("authorProfileId", "", { shouldValidate: false });
                          setValue("author", "", { shouldValidate: false });
                          setAuthorResultsOpen(true);
                        }}
                        onKeyDown={event => {
                          if (event.key === "Escape") setAuthorResultsOpen(false);
                          if (event.key === "Enter" && authorResultsOpen) event.preventDefault();
                        }}
                        className={`${getInputClass(!!errors.authorProfileId || !!errors.author)} pl-10`}
                        placeholder='Search author by name'
                      />
                      <input
                        {...register("authorProfileId")}
                        type='hidden'
                      />
                      <input
                        {...register("author")}
                        type='hidden'
                      />
                      <User
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                      {authorResultsOpen && (
                        <div
                          id='author-search-results'
                          role='listbox'
                          className='absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg'
                        >
                          {authorsLoading ? (
                            <p className='p-3 text-sm text-gray-500'>Searching authors…</p>
                          ) : authorSearchError ? (
                            <p className='p-3 text-sm text-red-600'>{authorSearchError}</p>
                          ) : authors.length || instructorMatches.length ? (
                            <>
                              {authors.map(author => (
                                <button
                                  key={author.id}
                                  type='button'
                                  role='option'
                                  aria-selected={watch("authorProfileId") === author.id}
                                  className='block w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus:bg-gray-100'
                                  onMouseDown={event => event.preventDefault()}
                                  onClick={() => {
                                    // The main author can't also be listed as a co-author.
                                    updateCoAuthors(
                                      coAuthors.filter(item => item.id !== author.id)
                                    );
                                    setValue("authorProfileId", author.id, {
                                      shouldValidate: true,
                                    });
                                    setValue("author", author.name, { shouldValidate: true });
                                    setAuthorSearch(author.name);
                                    setAuthorResultsOpen(false);
                                  }}
                                >
                                  {author.name}
                                  {author.instructorProfileId && (
                                    <span className='ml-2 text-xs text-gray-500'>Instructor</span>
                                  )}
                                </button>
                              ))}
                              {!!instructorMatches.length && (
                                <p className='border-t border-gray-100 px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500'>
                                  Registered instructors
                                </p>
                              )}
                              {instructorMatches.map(instructor => (
                                <button
                                  key={instructor.id}
                                  type='button'
                                  role='option'
                                  aria-selected={false}
                                  disabled={linkingInstructor}
                                  className='block w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus:bg-gray-100 disabled:opacity-50'
                                  onMouseDown={event => event.preventDefault()}
                                  onClick={async () => {
                                    // Create their author profile, so the book shows in their dashboard.
                                    setLinkingInstructor(true);
                                    setAuthorSearchError("");
                                    const created = await apiClient.post<{
                                      id: string;
                                      name: string;
                                    }>("/book/admin/authors", {
                                      instructorProfileId: instructor.id,
                                    });
                                    setLinkingInstructor(false);
                                    if (!created.success || !created.data) {
                                      setAuthorSearchError(
                                        created.message ||
                                          "Could not add this instructor as an author."
                                      );
                                      return;
                                    }
                                    const author = created.data;
                                    updateCoAuthors(
                                      coAuthors.filter(item => item.id !== author.id)
                                    );
                                    setValue("authorProfileId", author.id, {
                                      shouldValidate: true,
                                    });
                                    setValue("author", author.name, { shouldValidate: true });
                                    setAuthorSearch(author.name);
                                    setAuthorResultsOpen(false);
                                  }}
                                >
                                  {instructor.displayName}
                                  <span className='ml-2 text-xs text-gray-500'>
                                    Instructor · add as author
                                  </span>
                                </button>
                              ))}
                            </>
                          ) : (
                            <p className='p-3 text-sm text-gray-500'>No authors found.</p>
                          )}
                        </div>
                      )}
                    </div>
                    <p className='mt-1.5 text-xs text-gray-500'>
                      Registered instructors appear here too. When the main author is a registered
                      instructor, the book becomes theirs once published: they can edit it and are
                      paid for its sales. Create other missing authors from the Authors page.
                    </p>
                  </Field>
                  <Field
                    label='Publisher *'
                    error={errors.publisher?.message}
                  >
                    <div className='relative'>
                      <input
                        {...register("publisher")}
                        type='text'
                        className={`${getInputClass(!!errors.publisher)} pl-10`}
                        placeholder='Publisher Name'
                      />
                      <Building
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                    </div>
                  </Field>
                </div>

                <Field
                  label='Additional Authors (optional)'
                  error={errors.coAuthorIds?.message}
                >
                  <CoAuthorPicker
                    value={coAuthors}
                    onChange={updateCoAuthors}
                    mainAuthorId={watch("authorProfileId") || undefined}
                    inputClassName={getInputClass(!!errors.coAuthorIds)}
                  />
                  <p className='mt-1.5 text-xs text-gray-500'>
                    For books with more than one writer. Shown on the book page in this order, after
                    the main author.
                  </p>
                </Field>

                <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                  <Field
                    label='Translator'
                    error={errors.translator?.message}
                  >
                    <div className='relative'>
                      <input
                        {...register("translator")}
                        type='text'
                        className={`${getInputClass(!!errors.translator)} pl-10`}
                        placeholder='Translator Name (Optional)'
                      />
                      <Languages
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                    </div>
                  </Field>
                  <Field
                    label='Editor'
                    error={errors.editor?.message}
                  >
                    <div className='relative'>
                      <input
                        {...register("editor")}
                        type='text'
                        className={`${getInputClass(!!errors.editor)} pl-10`}
                        placeholder='Editor Name (Optional)'
                      />
                      <PenTool
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                    </div>
                  </Field>
                  <Field
                    label='Published Year *'
                    error={errors.publishYear?.message}
                  >
                    <div className='relative'>
                      <input
                        {...register("publishYear")}
                        type='number'
                        max={new Date().getFullYear() + 1}
                        placeholder='YYYY (e.g. 2024)'
                        className={`${getInputClass(!!errors.publishYear)} pl-10`}
                      />
                      <Calendar
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                    </div>
                  </Field>
                  <Field
                    label='Ratings (1-5) *'
                    error={errors.ratings?.message}
                  >
                    <div className='relative'>
                      <input
                        {...register("ratings")}
                        type='text'
                        className={`${getInputClass(!!errors.ratings)} pl-10`}
                        placeholder='Ratings (1-5)'
                      />
                      <Star
                        size={16}
                        className='absolute left-3.5 top-3.5 text-soft'
                      />
                    </div>
                  </Field>
                </div>

                <Field
                  label='Description *'
                  error={errors.description?.message}
                >
                  <textarea
                    {...register("description")}
                    rows={5}
                    className={`${getInputClass(!!errors.description)} resize-none`}
                    placeholder='Write the book summary here...'
                  />
                </Field>
              </div>
            </Card>

            {/* Pricing & Stock */}
            <Card
              icon={
                <DollarSign
                  size={15}
                  className='text-emerald-400'
                />
              }
              iconBg='bg-emerald-500/10'
              title='Pricing & Stock'
            >
              {isHardCoverSelected && (
                <div className='mb-4'>
                  <Field
                    label='Book Purchase Cost (TK)'
                    error={errors.purchaseCost?.message}
                  >
                    <input
                      {...register("purchaseCost")}
                      type='number'
                      min={0}
                      className={`${getInputClass(!!errors.purchaseCost)}`}
                    />
                  </Field>
                </div>
              )}
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-4'>
                {isHardCoverSelected && (
                  <>
                    <Field
                      label='HardCover Regular Price (TK) *'
                      error={errors.physicalRegularPrice?.message}
                    >
                      <input
                        {...register("physicalRegularPrice")}
                        type='number'
                        min={0}
                        className={`${getInputClass(!!errors.physicalRegularPrice)}`}
                      />
                    </Field>
                    <Field
                      label='HardCover Sale Price (TK) *'
                      error={errors.physicalSalePrice?.message}
                    >
                      <input
                        {...register("physicalSalePrice")}
                        type='number'
                        min={0}
                        className={getInputClass(!!errors.physicalSalePrice)}
                      />
                    </Field>
                  </>
                )}
                {isEbookSelected && (
                  <>
                    <Field
                      label='Ebook Regular Price (TK) *'
                      error={errors.digitalRegularPrice?.message}
                    >
                      <input
                        {...register("digitalRegularPrice")}
                        type='number'
                        min={0}
                        className={`${getInputClass(!!errors.digitalRegularPrice)}`}
                      />
                    </Field>
                    <Field
                      label='Ebook Sale Price (TK) *'
                      error={errors.digitalSalePrice?.message}
                    >
                      <input
                        {...register("digitalSalePrice")}
                        type='number'
                        min={0}
                        className={getInputClass(!!errors.digitalSalePrice)}
                      />
                    </Field>
                  </>
                )}
              </div>
              {isHardCoverSelected && (
                <Field
                  label='Stock Quantity'
                  error={errors.stock?.message}
                >
                  <input
                    {...register("stock")}
                    type='number'
                    min={0}
                    className={getInputClass(!!errors.stock)}
                  />
                </Field>
              )}
            </Card>

            {/* Specifications */}
            <Card
              icon={
                <Hash
                  size={15}
                  className='text-amber-400'
                />
              }
              iconBg='bg-amber-500/10'
              title='Specifications'
            >
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-4'>
                <Field
                  label='ISBN'
                  error={errors.isbn?.message}
                >
                  <input
                    {...register("isbn")}
                    type='text'
                    className={getInputClass(!!errors.isbn)}
                    placeholder='978-...'
                  />
                </Field>
                <Field
                  label='Edition'
                  error={errors.edition?.message}
                >
                  <input
                    {...register("edition")}
                    type='text'
                    className={getInputClass(!!errors.edition)}
                    placeholder='1st Edition'
                  />
                </Field>
                <Field
                  label='Pages *'
                  error={errors.pages?.message}
                >
                  <input
                    {...register("pages")}
                    type='number'
                    className={getInputClass(!!errors.pages)}
                    placeholder='Number of Pages'
                  />
                </Field>
                <Field
                  label='Language *'
                  error={errors.language?.message}
                >
                  <select
                    {...register("language")}
                    className={getInputClass(!!errors.language)}
                  >
                    <option value=''>Select Language</option>
                    <option value='Bengali'>Bengali</option>
                    <option value='English'>English</option>
                    <option value='Arabic'>Arabic</option>
                  </select>
                </Field>
              </div>
              {isHardCoverSelected && (
                <Field
                  label='Book Weight (KG)'
                  error={errors.weight?.message}
                >
                  <input
                    {...register("weight")}
                    type='number'
                    className={getInputClass(!!errors.weight)}
                    placeholder='Book Weight (KG)'
                  />
                </Field>
              )}
            </Card>

            {/* SEO Meta */}
            {/* <Card
              icon={
                <Search
                  size={15}
                  className='text-violet-400'
                />
              }
              iconBg='bg-violet-500/10'
              title='SEO Meta'
            >
              <div className='space-y-4'>
                <Field
                  label='Meta Keywords'
                  error={errors.metaKeywords?.message}
                >
                  <input
                    {...register("metaKeywords")}
                    type='text'
                    className={getInputClass(!!errors.metaKeywords)}
                    placeholder='Islamic, Spirituality...'
                  />
                </Field>
                <Field
                  label='Meta Description'
                  error={errors.metaDescription?.message}
                >
                  <textarea
                    {...register("metaDescription")}
                    rows={3}
                    className={`${getInputClass(!!errors.metaDescription)} resize-none`}
                    placeholder='Short SEO summary...'
                  />
                </Field>
              </div>
            </Card> */}
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div className='space-y-6'>
            {/* Book Cover */}
            <Card
              icon={
                <ImageIcon
                  size={15}
                  className='text-pink-400'
                />
              }
              iconBg='bg-pink-500/10'
              title='Book Cover'
            >
              <Field
                label=''
                error={
                  (errors.coverImage?.message as string) ||
                  imageError ||
                  imageUploadError ||
                  undefined
                }
              >
                {imageUploadLoading ? (
                  <div className='p-6 rounded border border-white/10 flex items-center justify-center gap-2'>
                    <Loader className='animate-spin' /> Uploading...
                  </div>
                ) : (
                  <>
                    {uploadedCover || coverPreview ? (
                      <div className='relative rounded overflow-hidden border border-white/10 group'>
                        <Image
                          width={BOOK_COVER.width}
                          height={BOOK_COVER.height}
                          priority
                          unoptimized
                          src={coverPreview as string}
                          alt='Cover Image Preview'
                          className='aspect-[2/3] w-full h-auto object-cover'
                        />
                        <button
                          type='button'
                          onClick={() => removeFile("coverImage")}
                          className='absolute top-2 right-2 p-2 bg-red-500/90 text-white rounded opacity-0 group-hover:opacity-100 transition-all cursor-pointer'
                        >
                          <X size={16} />
                        </button>
                        <div className='absolute bottom-2 left-2 px-2 py-1 bg-black/60 backdrop-blur rounded text-xs text-white'>
                          {BOOK_COVER.ratioLabel} · {BOOK_COVER.width} × {BOOK_COVER.height}px
                        </div>
                      </div>
                    ) : (
                      <div className='relative'>
                        <input
                          type='file'
                          accept={BOOK_COVER.accept}
                          className='absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10'
                          onChange={e => void handleImageUpload(e)}
                        />
                        <div
                          className={`border-2 border-dashed rounded p-8 flex flex-col items-center justify-center transition-all ${imageError || imageUploadError || errors.coverImage ? "border-red-500/30 bg-red-500/5" : "border-white/10 hover:border-indigo-500/30 hover:bg-indigo-500/5"}`}
                        >
                          <div className='w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center mb-3'>
                            <Upload
                              size={18}
                              className='text-soft'
                            />
                          </div>
                          <p className='text-sm font-medium text-soft text-center'>Upload Cover</p>
                          <span className='text-xs text-soft mt-1 text-center'>
                            {BOOK_COVER_GUIDANCE}
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Field>
              {coverNote && (
                <p
                  role='status'
                  className='mt-2 text-xs text-amber-500'
                >
                  {coverNote}
                </p>
              )}
            </Card>

            {/* Preview PDF */}
            <Card
              icon={
                <Eye
                  size={15}
                  className='text-cyan-400'
                />
              }
              iconBg='bg-cyan-500/10'
              title='Preview PDF (Read Only, optional)'
            >
              <Field
                label='For user preview. Leave empty if you have no sample pages.'
                error={(errors.previewPdf?.message as string) || fileUploadErrors.previewPdf}
              >
                {fileLoading === "previewPdf" ? (
                  <div className='p-6 rounded border border-white/10 flex items-center justify-center gap-2'>
                    <Loader className='animate-spin' /> Uploading file...
                  </div>
                ) : (
                  <>
                    {uploadedPreviewPdf ? (
                      <FilePreviewItem
                        file={uploadedPreviewPdf as File}
                        fileName={uploadedPdfPreview as string}
                        onRemove={() => removeFile("previewPdf")}
                        onPreview={() => setIsPdfModalOpen(true)}
                      />
                    ) : (
                      <div className='relative'>
                        <input
                          type='file'
                          accept='.pdf'
                          className='absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10'
                          onChange={e => handlePdfUpload(e, "previewPdf")}
                        />
                        <div className='border-2 border-dashed border-white/10 rounded p-6 flex flex-col items-center justify-center hover:border-cyan-500/30 hover:bg-cyan-500/5 transition-all'>
                          <Upload
                            size={18}
                            className='text-soft mb-2'
                          />
                          <span className='text-xs text-soft'>Upload PDF for Preview</span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Field>
            </Card>

            {/* Category & Format */}
            <Card
              icon={
                <Tag
                  size={15}
                  className='text-blue-400'
                />
              }
              iconBg='bg-blue-500/10'
              title='Category & Format'
            >
              <div className='space-y-5'>
                <Field
                  label='Category *'
                  error={errors.category?.message}
                >
                  <select
                    {...register("category")}
                    className={getInputClass(!!errors.category)}
                  >
                    <option value=''>Select Category</option>
                    {categories &&
                      categories.map((cat: any) => (
                        <option
                          key={cat.id}
                          value={cat.name}
                        >
                          {cat.name}
                        </option>
                      ))}
                  </select>
                </Field>

                <Field
                  label='Format *'
                  error={errors.formats?.message}
                >
                  <div className='grid grid-cols-2 gap-3 mt-1'>
                    <Controller
                      name='formats'
                      control={control}
                      render={({ field }) => (
                        <>
                          {["Hardcover", "E-Book"].map(fmt => (
                            <label
                              key={fmt}
                              className={`flex items-center gap-3 border rounded px-4 py-3 cursor-pointer transition-colors duration-300 ${field.value.includes(fmt) ? "bg-orange border-0" : "bg-transparent border-white/10 hover:border-white/20"}`}
                            >
                              <input
                                type='checkbox'
                                value={fmt}
                                checked={field.value.includes(fmt)}
                                onChange={e => {
                                  const checked = e.target.checked;
                                  const newValue = checked
                                    ? [...field.value, fmt]
                                    : field.value.filter(v => v !== fmt);
                                  field.onChange(newValue);
                                  handleEbookFormatChange(newValue);
                                }}
                                className='w-4 h-4 accent-orange-dark'
                              />
                              <span className='text-sm'>{fmt}</span>
                            </label>
                          ))}
                        </>
                      )}
                    />
                  </div>
                </Field>
              </div>
            </Card>

            {/* Conditional E-Book Upload */}
            {isEbookSelected && (
              <div className='animate-slide-up'>
                <Card
                  icon={
                    <FileText
                      size={15}
                      className='text-orange-light'
                    />
                  }
                  iconBg='bg-orange-500/10'
                  title='Full E-Book File'
                >
                  <Field
                    label='Product File'
                    error={(errors.ebookPdf?.message as string) || fileUploadErrors.ebookPdf}
                  >
                    {fileLoading === "ebookPdf" ? (
                      <div className='p-6 rounded border border-white/10 flex items-center justify-center gap-2'>
                        <Loader className='animate-spin' /> Uploading file...
                      </div>
                    ) : (
                      <>
                        {uploadedEbookPdf ? (
                          <FilePreviewItem
                            file={uploadedEbookPdf as File}
                            fileName={uploadedEbookPreview as string}
                            onRemove={() => removeFile("ebookPdf")}
                          />
                        ) : (
                          <div className='relative'>
                            <input
                              type='file'
                              accept='.pdf'
                              className='absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10'
                              onChange={e => handlePdfUpload(e, "ebookPdf")}
                            />
                            <div className='border-2 border-dashed border-white/10 rounded p-6 flex flex-col items-center justify-center hover:border-orange-500/30 hover:bg-orange-500/5 transition-all'>
                              <Upload
                                size={18}
                                className='text-soft mb-2'
                              />
                              <span className='text-xs text-soft'>Upload Full Book PDF</span>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </Field>
                </Card>
              </div>
            )}
          </div>
        </form>
      </main>

      {/* ── PDF READER MODAL (Using react-pdf) ── */}
      {isPdfModalOpen && pdfPreviewUrl && (
        <PdfPreviewModal
          url={pdfPreviewUrl}
          fileName={uploadedPreviewPdf instanceof File ? uploadedPreviewPdf.name : "Preview"}
          onClose={() => setIsPdfModalOpen(false)}
        />
      )}
    </div>
  );
}

// ─── HELPER COMPONENTS ─────────────────────────────────────────────

// 2. File Item UI
function FilePreviewItem({
  file,
  fileName,
  onRemove,
  onPreview,
}: {
  file: File;
  fileName?: string;
  onRemove: () => void;
  onPreview?: () => void;
}) {
  return (
    <div className='flex items-center gap-3 bg-transparent border border-white/10 rounded p-3 group'>
      <div className='w-10 h-10 bg-indigo-500/10 rounded flex items-center justify-center shrink-0'>
        <FileText
          size={17}
          className='text-indigo-400'
        />
      </div>
      <div className='flex-1 min-w-0'>
        <p className='text-sm font-medium truncate text-text'>{file.name || fileName}</p>
        <p className='text-xs text-soft'>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
      </div>
      <div className='flex items-center gap-1'>
        {onPreview && (
          <button
            type='button'
            onClick={onPreview}
            className='p-1.5 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 transition-colors'
            title='Preview PDF'
          >
            <Eye size={14} />
          </button>
        )}
        <button
          type='button'
          onClick={onRemove}
          className='p-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors'
          title='Remove'
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

// 3. UI Helpers
function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div className='space-y-2'>
      <div className='flex justify-between items-center'>
        <label className='block text-sm font-semibold uppercase tracking-widest text-soft'>
          {label}
        </label>
        {error && (
          <span className='flex items-center gap-1 text-xs text-red-400 font-medium'>
            <AlertCircle size={10} /> {error}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function Card({
  icon,
  iconBg,
  title,
  children,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className='bg-transparent border border-white/[0.07] rounded overflow-hidden'>
      <div className='flex items-center gap-3 px-6 py-4 border-b border-white/5'>
        <div className={`p-2 rounded ${iconBg}`}>{icon}</div>
        <h2 className='text-sm font-semibold text-white'>{title}</h2>
      </div>
      <div className='p-6'>{children}</div>
    </div>
  );
}

const getInputClass = (hasError: boolean) =>
  `w-full bg-transparent border rounded px-4 py-3 text-sm placeholder:text-soft focus:outline-none focus:border-none [&>option]:bg-[#070F1D] [&::-webkit-inner-spin-button]:appearance-none transition-all ${
    hasError
      ? "border-red-500/50 focus:border-red-500 focus:ring-1 focus:ring-red-500/20"
      : "border-white/[0.07] focus:ring-1 focus:ring-orange"
  }`;
