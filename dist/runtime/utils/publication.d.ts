import type { CollectionQueryBuilder } from '@nuxt/content';
import type { BlogPublication, NormalizedBlogSection } from '../../core.js';
export declare function publicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection): CollectionQueryBuilder<T>;
export declare function orderedPublicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection): CollectionQueryBuilder<T>;
export declare function matchesBlogSchedule({ status, publishedAt }: BlogPublication): boolean;
