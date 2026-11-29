/** Row shapes shared across server modules (snake_case DB → camelCase domain). */

/** Minimal user shape attached to admin/customer views. */
export interface ProductMedia {
  url: string;
  alt: string;
  kind: 'image' | 'video';
}
