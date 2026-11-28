/** Row shapes shared across server modules (snake_case DB → camelCase domain). */
import type { ProductKind, ToolKey } from '@wkey/templates';

export interface Category {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  sort: number;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface ProductMedia {
  url: string;
  alt: string;
  kind: 'image' | 'video';
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categoryId: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  kind: ProductKind;
  style: string | null;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  isFree: boolean;
  status: 'draft' | 'published' | 'archived';
  featured: boolean;
  sort: number;
  platforms: string[];
  included: string[];
  media: ProductMedia[];
  tool: ToolKey | null;
  installGuide: string | null;
  licenseType: 'standard' | 'extended';
  seoTitle: string | null;
  seoDescription: string | null;
  templateIds: string[];
  bundleProductIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateRow {
  id: string;
  version: number;
  kind: string;
  style: string;
  name: string;
  tier: 'free' | 'premium';
  status: 'draft' | 'published' | 'archived';
  previewUrl: string | null;
}
