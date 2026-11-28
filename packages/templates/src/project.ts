/**
 * Project = a user's customization of a template. Stored as JSON in `projects.document`.
 * Never duplicates the template: it stores only deltas, so template fixes propagate
 * (pinned by templateVersion; the editor offers to upgrade).
 */
import { z } from 'zod';
import { Layer } from './schema';

export const PROJECT_SCHEMA_VERSION = 1 as const;

export const ArtboardEdits = z.object({
  /** partial layer props keyed by layer id; only props allowed by layer.editable are applied */
  overrides: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
  /** user-added layers (ids must start with 'u_'), drawn above template layers unless `order` says otherwise */
  added: z.array(Layer).max(100).default([]),
  /** ids of template layers the user deleted (only if layer.editable includes 'delete') */
  removed: z.array(z.string()).default([]),
  /** optional full z-order (bottom → top) of layer ids */
  order: z.array(z.string()).optional(),
});
export type ArtboardEdits = z.infer<typeof ArtboardEdits>;

export const ProjectDocument = z.object({
  schemaVersion: z.literal(PROJECT_SCHEMA_VERSION).default(PROJECT_SCHEMA_VERSION),
  templateId: z.string(),
  templateVersion: z.number().int(),
  /** artboard shown in the editor; exports may target any artboard */
  artboardId: z.string(),
  /** inherit unset fields from the Brand Vault */
  brandSync: z.boolean().default(true),
  /** user-entered field values (win over brand + defaults) */
  fields: z.record(z.string(), z.unknown()).default({}),
  artboards: z.record(z.string(), ArtboardEdits).default({}),
});
export type ProjectDocument = z.infer<typeof ProjectDocument>;
export type ProjectDocumentInput = z.input<typeof ProjectDocument>;

export function newProjectDocument(templateId: string, templateVersion: number, artboardId: string, fields: Record<string, unknown> = {}): ProjectDocument {
  return ProjectDocument.parse({ templateId, templateVersion, artboardId, fields, artboards: {} });
}

/** Max serialized size accepted by the API (cost + abuse control). */
export const MAX_PROJECT_BYTES = 256 * 1024;
