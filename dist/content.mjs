import { property, defineCollection } from '@nuxt/content';
import { z } from 'zod';
import { parseBlogReleaseTime, normalizeBlogConfig } from './core.mjs';

const blogPublicationSchema = z.object({
  date: z.date().optional(),
  // A bare z.date() becomes a SQL DATE in Nuxt Content and loses the release time.
  publishedAt: z.union([z.date(), z.string()]).refine((value) => typeof parseBlogReleaseTime(value) === "number", "Expected a valid release date or zoned timestamp with millisecond precision.").optional(),
  updatedAt: z.date().optional(),
  published: z.boolean().nullable().prefault(true),
  status: z.enum(["draft", "scheduled", "published"]).optional(),
  categories: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional()
});
const blogPostSchema = blogPublicationSchema.extend({
  authors: z.array(z.string()).optional(),
  category: z.string().optional(),
  image: z.object({
    src: property(z.string()).editor({ input: "media" }),
    alt: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    position: z.string().optional()
  }).optional(),
  header: property(z.object({})).inherit("@nuxt/ui/components/PageHeader.vue").optional(),
  toc: z.boolean().default(true)
});
const blogCollectionIndexes = [
  { columns: ["published", "date"] },
  { columns: ["published", "category", "date"] },
  { columns: ["status", "publishedAt"] }
];
function createBlogCollectionSchema(options = {}) {
  const baseSchema = options.baseSchema ? options.baseSchema.extend(blogPublicationSchema.shape) : blogPostSchema;
  return baseSchema.extend(options.schema ?? {});
}
function defineBlogCollection(options) {
  const schema = createBlogCollectionSchema(options);
  const field = options.schema?.published;
  const blogDefaultPublished = !field || z.safeParse(field, void 0).data === true;
  const collection = defineCollection({
    type: "page",
    source: options.source,
    schema: blogDefaultPublished ? schema.extend({ published: z.boolean().optional() }) : schema,
    indexes: options.indexes ?? blogCollectionIndexes
  });
  return Object.assign(collection, { blogDefaultPublished });
}
function defineBlogCollections(config, definitions) {
  const normalized = normalizeBlogConfig(config);
  const collections = {};
  for (const [sectionKey, section] of Object.entries(normalized.sections)) {
    const definition = definitions[sectionKey];
    if (!definition)
      throw new Error(`[happydesigns/blog] Missing collection definition for section "${sectionKey}".`);
    collections[section.collection] = defineBlogCollection(definition);
  }
  const unknownDefinitions = Object.keys(definitions).filter((key) => !normalized.sections[key]);
  if (unknownDefinitions.length > 0)
    throw new Error(`[happydesigns/blog] Unknown section definitions: ${unknownDefinitions.join(", ")}.`);
  return collections;
}

export { blogCollectionIndexes, blogPostSchema, blogPublicationSchema, createBlogCollectionSchema, defineBlogCollection, defineBlogCollections };
