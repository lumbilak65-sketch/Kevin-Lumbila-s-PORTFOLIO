import sources from '../../sources.json' with { type: 'json' };
import type { SourceConfig } from '../core/sources.ts';
export const SOURCE_CONFIG = sources as SourceConfig;
