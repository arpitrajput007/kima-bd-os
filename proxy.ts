import { NextResponse } from 'next/server'

// Site disabled: every production request (pages, API routes, static assets)
// gets a 503. Local `next dev` still works. To re-enable, revert this commit,
// which also restores the cron jobs in vercel.json.
export function proxy() {
  if (process.env.NODE_ENV !== 'production') return NextResponse.next()

  return new NextResponse('This site has been disabled.', {
    status: 503,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export const config = {
  matcher: '/:path*',
}
