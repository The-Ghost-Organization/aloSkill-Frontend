export type WeeklyBookMetrics = {
  units: number;
  sales: number;
  revenue: number;
  dailyUnits: number[];
  dailySales: number[];
  dailyRevenue: number[];
};

export type DraftBook = {
  id: string;
  title: string;
  author: string;
  coverImage: string;
  formats: string[];
  physicalRegularPrice: number | null;
  digitalRegularPrice: number | null;
  updatedAt: string;
  category: { id: string; name: string } | null;
};

export type BookState = {
  /** Drafts saved from the admin form; older API builds leave this out. */
  drafts?: DraftBook[];
  totalBooks: number;
  totalSold: number;
  totalStock: number;
  totalRevenue: number;
  totalProfit: number;
  salesInsights: { thisWeek: WeeklyBookMetrics; previousWeek: WeeklyBookMetrics };
  bookBreakdown: {
    id: string;
    status: string;
    coverImage: string;
    viewCount: number;
    suspendReason: string | null;
    adminNote: string | null;
    createdAt: string;
    updatedAt: string;
    category: { id: string; name: string } | null;
    _count: { reviews: number; wishlistedBy: number };
    title: string;
    author: string;
    physicalRegularPrice: number | null;
    physicalSalePrice: number | null;
    digitalRegularPrice: number | null;
    digitalSalePrice: number | null;
    stock: number;
    formats: string[];
    orderItem: {
      id: string;
      price: number;
      quantity: number;
    }[];
    totalEarning: number;
  }[];
};

export type BookEditData = {
  id: string;
  title: string;
  author: string;
  authorProfileId: string | null;
  coAuthors?: { id: string; name: string; slug: string }[];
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
  totalEarning: number;
  viewCount: number;
  status: string;
  metaKeywords: string | null;
  metaDescription: string | null;
  coverImage: string;
  category: {
    id: string;
    name: string;
    slug: string;
    parentId: string | null;
  } | null;
  files: {
    id: string;
    createdAt: string;
    name: string;
    url: string;
    fileType: string;
    bookId: string;
  }[];
} | null;

export type BulkBookImportError = {
  field: string;
  message: string;
};

export type BulkBookImportRowResult = {
  row: number;
  success: boolean;
  bookId?: string;
  errors?: BulkBookImportError[];
};

export type BulkBookImportResult = {
  total: number;
  imported: number;
  failed: number;
  results: BulkBookImportRowResult[];
};
