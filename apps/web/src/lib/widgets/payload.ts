/** Shapes shared by the sources API and the hosted page (client-safe types only). */
import type { BrandProfile, ProjectDocument, Template } from '@wkey/templates';
import type { LiveData, WidgetConfig, WidgetType } from './schema';

export type SourceKind = 'widget' | 'overlay' | 'screen';

/**
 * GET /api/s/[token] — everything the hosted page needs to render, and nothing else
 * (no owner id, email, project id or source id).
 */
export type PublicSourcePayload =
  | {
      kind: 'widget';
      widgetType: WidgetType;
      /** render-ready config (brand socials already expanded) */
      config: WidgetConfig;
      data: LiveData;
      brand: null;
      watermark: false;
      updatedAt: string;
    }
  | {
      kind: 'overlay' | 'screen';
      config: Record<string, never>;
      template: Template;
      document: ProjectDocument;
      /** owner's Brand Vault (public-facing creator branding only) */
      brand: BrandProfile;
      /** asset://<id> → short-lived signed URL, only for assets this document renders */
      assets: Record<string, string>;
      watermark: boolean;
      data: LiveData;
      updatedAt: string;
    };

/** Owner-facing source (GET /api/sources, /api/sources/[id]). */
export interface OwnerSource {
  id: string;
  kind: SourceKind;
  widgetType: WidgetType | null;
  name: string;
  projectId: string | null;
  projectName: string | null;
  config: WidgetConfig | null;
  live: LiveData;
  token: string;
  url: string;
  enabled: boolean;
  lastSeenAt: string | null;
  createdAt: string;
  editedAt: string;
  /** recommended OBS width/height */
  size: { width: number; height: number } | null;
}
