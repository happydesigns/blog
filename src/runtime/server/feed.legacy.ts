import { createError, defineEventHandler, getRequestURL, setHeader } from 'h3'
import { useRuntimeConfig } from '#imports'
import { renderFeed } from './feed'

export default defineEventHandler(async (event) => {
  const feed = await renderFeed(event, getRequestURL(event), useRuntimeConfig(event))
  if (!feed)
    throw createError({ statusCode: 404, statusMessage: 'Feed not found' })
  setHeader(event, 'content-type', feed.contentType)
  return feed.body
})
