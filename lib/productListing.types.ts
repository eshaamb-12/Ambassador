/** Storefront product row shape (API / SSR listing). */
export type PublicListingProduct = {
  _id: string;
  slug?: string;
  name: string;
  productModel?: string;
  about?: string;
  price?: number;
  originalPrice: number;
  stock: number;
  images: string[];
  features: string[];
  brands: string[];
  specifications: Record<string, string>;
  categories: Array<{ title?: string; slug?: string; sortOrder?: number }>;
  avgRating: number;
  reviewCount: number;
};