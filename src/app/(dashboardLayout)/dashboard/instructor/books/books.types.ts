/** A published book someone else (usually Aloskill) uploaded with you as an author. */
export type LinkedBook = {
  id: string;
  title: string;
  author: string;
  formats: string[];
  physicalRegularPrice: number | string | null;
  physicalSalePrice: number | string | null;
  digitalRegularPrice: number | string | null;
  digitalSalePrice: number | string | null;
  status: string;
  createdAt: string;
  role: "AUTHOR" | "CO_AUTHOR";
  unitsSold: number;
};

export type InstructorBookState = {
  /** Missing until the server update is deployed. */
  linkedBooks?: LinkedBook[];
  totalBooks: number;
  totalSold: number;
  totalStock: number;
  totalRevenue: number;
  bookBreakdown: Array<{
    id: string;
    status: "DRAFT" | "PENDING" | "APPROVED";
    title: string;
    author: string;
    physicalRegularPrice: number | null;
    physicalSalePrice: number | null;
    digitalRegularPrice: number | null;
    digitalSalePrice: number | null;
    stock: number;
    formats: string[];
    createdAt: string;
    orderItem: Array<{ id: string; price: number }>;
    totalEarning: number;
  }>;
};

export type BookEditData = {
  id: string;
  title: string;
  author: string;
  translator: string | null;
  editor: string | null;
  publisher: string;
  publishYear: number;
  ratings: number;
  description: string;
  purchaseCost: number;
  physicalRegularPrice: number;
  physicalSalePrice: number;
  digitalRegularPrice: number;
  digitalSalePrice: number;
  stock: number;
  isbn: string | null;
  edition: string | null;
  pages: number | null;
  weight: number | null;
  language: string;
  formats: string[];
  status: string;
  metaKeywords: string | null;
  metaDescription: string | null;
  coverImage: string;
  category: { id: string; name: string; slug: string; parentId: string | null } | null;
  files: Array<{
    id: string;
    createdAt: string;
    name: string;
    url: string;
    fileType: string;
    bookId: string;
  }>;
} | null;
