import { NextRequest, NextResponse } from 'next/server'
import { fetchBlogPosts } from '@/lib/blog'
import { parseTagParams } from '@/lib/blog-tags'
import { moduleRoute } from '@/lib/site-settings.server'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams

  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '12', 10)
  const tags = parseTagParams({ tag: searchParams.get('tag'), tags: searchParams.get('tags') })

  return moduleRoute('news', async () => {
    const result = await fetchBlogPosts({ page, limit, tags })
    return NextResponse.json(result)
  })
}
