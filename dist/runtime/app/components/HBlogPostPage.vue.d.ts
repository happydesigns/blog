import type { ContentSurroundLink } from '@nuxt/ui';
type __VLS_Props = {
    section?: string;
    path?: string;
    preview?: boolean;
    showSurround?: boolean;
};
declare const __VLS_template: () => {
    __VLS_Slots: {
        header?: (props: {
            post: import("#imports").ResolvedBlogPost;
            section: import("../../../core.js").NormalizedBlogSection;
        }) => any;
    } & {
        before?: (props: {
            post: import("#imports").ResolvedBlogPost;
            section: import("../../../core.js").NormalizedBlogSection;
        }) => any;
    } & {
        default?: (props: {
            post: import("#imports").ResolvedBlogPost;
            section: import("../../../core.js").NormalizedBlogSection;
        }) => any;
    } & {
        after?: (props: {
            post: import("#imports").ResolvedBlogPost;
            section: import("../../../core.js").NormalizedBlogSection;
        }) => any;
    } & {
        surround?: (props: {
            post: import("#imports").ResolvedBlogPost;
            section: import("../../../core.js").NormalizedBlogSection;
            surround: (ContentSurroundLink | null)[] | undefined;
        }) => any;
    };
};
type __VLS_Slots = ReturnType<typeof __VLS_template>['__VLS_Slots'];
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    showSurround: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
