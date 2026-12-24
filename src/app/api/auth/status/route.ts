import { NextResponse } from 'next/server'
import { isPasswordSetup } from '@/lib/auth'

// Reads live data, so render on each request instead of once at build time.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const isSetup = await isPasswordSetup()
    return NextResponse.json({ isSetup })
  } catch (error) {
    console.error('Auth status error:', error)
    return NextResponse.json({ isSetup: false })
  }
}
