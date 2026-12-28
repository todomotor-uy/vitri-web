import { put } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { apiKeyMatches, unauthorized } from '@/lib/api-key'

export async function POST(request: Request) {
  if (!apiKeyMatches(request, process.env.UPLOAD_API_KEY)) return unauthorized()

  const { searchParams } = new URL(request.url)
  const filename = searchParams.get('filename')

  if (!filename) {
    return NextResponse.json(
      { error: 'Filename is required' },
      { status: 400 }
    )
  }

  if (!request.body) {
    return NextResponse.json(
      { error: 'No file provided' },
      { status: 400 }
    )
  }

  try {
    const blob = await put(filename, request.body, {
      access: 'public',
    })

    return NextResponse.json(blob)
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      { error: 'Failed to upload file' },
      { status: 500 }
    )
  }
}
