import type { CollectionQueryBuilder } from '@nuxt/content';
import type { BlogPublication, NormalizedBlogSection } from '../../core.js';
export declare function publicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>): CollectionQueryBuilder<T>;
export declare function orderedPublicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>, sort: NormalizedBlogSection['sort']): CollectionQueryBuilder<T>;
export declare function matchesBlogSchedule({ status, publishedAt }: BlogPublication): boolean;
