/**
 * Initial WKeyClub catalog — original templates across 10 visual styles + storefront product seeds.
 * Authoring guide: docs/TEMPLATES.md. Each style lives in ./styles/<style>.ts and is built with ./kit.ts.
 */
import { parseTemplate, type Template } from '../schema';
import type { Catalog } from './types';
import * as tactical from './styles/tactical';
import * as competitiveFps from './styles/competitive-fps';
import * as cyberpunk from './styles/cyberpunk';
import * as retroArcade from './styles/retro-arcade';
import * as japanese from './styles/japanese-streetwear';
import * as vaporwave from './styles/vaporwave';
import * as cleanPro from './styles/clean-professional';
import * as cozy from './styles/cozy';
import * as darkEditorial from './styles/dark-editorial';
import * as minimalist from './styles/minimalist';
import * as scrapbook from './styles/scrapbook';
import * as comicBook from './styles/comic-book';
import * as handDrawn from './styles/hand-drawn';
import * as paint from './styles/paint';
import * as scenes from './styles/scenes';
import * as business from './business/index';
import * as widgets from './widgets/index';
import { buildProducts } from './products';
import { buildBusinessProducts } from './products-business';
export * from './types';

const STYLE_MODULES = [tactical, competitiveFps, cyberpunk, retroArcade, japanese, vaporwave, cleanPro, cozy, darkEditorial, minimalist, scrapbook, comicBook, handDrawn, paint, scenes];

/** Template JSON as authored (before schema defaults are applied). */
export const TEMPLATE_SOURCES = [...STYLE_MODULES.flatMap((m) => m.templates), ...business.templates, ...widgets.templates];

export const TEMPLATES: Template[] = TEMPLATE_SOURCES.map((t) => parseTemplate(t));

export const PRODUCTS = [...buildProducts(TEMPLATES), ...buildBusinessProducts(TEMPLATES)];

export const CATALOG: Catalog = { templates: TEMPLATES, products: PRODUCTS };
