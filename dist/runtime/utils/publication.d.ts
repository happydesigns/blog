import type { CollectionQueryBuilder } from '@nuxt/content';
import type { BlogPublication, NormalizedBlogSection } from '../../core.js';
export declare function readPublicBlogPost<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection, now?: Date): Promise<T | null>;
export declare function readPublicBlogPosts<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection, now?: Date): Promise<T[]>;
