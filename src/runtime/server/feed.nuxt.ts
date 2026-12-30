import { createError, defineEventHandler, useRuntimeConfig } from 'nuxt/server'
import { renderFeed } from './feed'

export default defineEventHandler(async (event) => {
  const feed = await renderFeed(event, event.url, useRuntimeConfig())
  if (!feed)
    throw createError({ status: 404, statusText: 'Feed not found' })
  event.res.headers.set('content-type', feed.contentType)
  return feed.body
})
