import type { PageCollectionItemBase } from '@nuxt/content';
import type { BadgeProps, UserProps } from '@nuxt/ui';
import type { MaybeRefOrGetter } from 'vue';
import type { BlogPublication } from '../../../core.js';
export type BlogPostDocument = PageCollectionItemBase & BlogPublication & {
    toc?: boolean;
};
export interface ResolvedBlogPost extends BlogPostDocument {
    resolvedAuthors: UserProps[];
    resolvedBadge?: BadgeProps;
}
export interface UseBlogPostsOptions {
    section?: MaybeRefOrGetter<string | undefined>;
    page?: MaybeRefOrGetter<number | undefined>;
    itemsPerPage?: MaybeRefOrGetter<number | undefined>;
    category?: MaybeRefOrGetter<string | undefined>;
    tag?: MaybeRefOrGetter<string | undefined>;
    author?: MaybeRefOrGetter<string | undefined>;
    lazy?: MaybeRefOrGetter<boolean | undefined>;
}
export declare function resolveBlogAuthors(posts: BlogPostDocument[], collection: string | false): Promise<Map<string, UserProps>>;
export declare function useBlogPosts(options?: UseBlogPostsOptions): import("nuxt/app").AsyncData<{
    posts: ResolvedBlogPost[];
    page: number;
    pageCount: number;
    total: number;
} | {
    posts: ResolvedBlogPost[];
    page: number;
    pageCount: number;
    total: number;
}, import("nuxt/app").NuxtError<unknown> | undefined>;
