import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { INTERNAL_HEADER, SESSION_COOKIE, siteToken } from '@/lib/site-auth'

const LOGIN_PATH = '/__login'

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function loginPage(error?: string) {
  return new NextResponse(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in</title>
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0e0f15; color:#e5e7eb; font:15px system-ui,sans-serif }
  form { width:min(320px,86vw); display:grid; gap:12px }
  input,button { font:inherit; padding:12px 14px; border-radius:10px; border:1px solid #2a2d3a }
  input { background:#171922; color:inherit }
  button { background:#22d3ee; color:#06222a; font-weight:600; cursor:pointer }
  p { margin:0; color:#f87171 }
</style>
</head>
<body>
<form method="post" action="${LOGIN_PATH}">
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Enter</button>
  ${error ? `<p>${error}</p>` : ''}
</form>
</body>
</html>`,
    { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
}

// Every production request needs the site password. Local `next dev` is open.
export async function proxy(request: NextRequest) {
  if (process.env.NODE_ENV !== 'production') return NextResponse.next()

  const token = siteToken()
  if (!token) {
    return new NextResponse('Locked: SITE_PASSWORD is not set.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  const { pathname } = request.nextUrl

  const presented =
    request.headers.get(INTERNAL_HEADER) ?? request.cookies.get(SESSION_COOKIE)?.value
  if (presented && safeEqual(presented, token)) return NextResponse.next()

  const cronSecret = process.env.CRON_SECRET
  if (
    cronSecret &&
    pathname.startsWith('/api/cron/') &&
    safeEqual(request.headers.get('authorization') ?? '', `Bearer ${cronSecret}`)
  ) {
    return NextResponse.next()
  }

  if (pathname === LOGIN_PATH && request.method === 'POST') {
    const password = (await request.formData().catch(() => null))?.get('password')
    if (typeof password !== 'string' || !safeEqual(password, process.env.SITE_PASSWORD!)) {
      await new Promise(resolve => setTimeout(resolve, 1000))
      return loginPage('Wrong password.')
    }
    const response = NextResponse.redirect(new URL('/', request.url), 303)
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })
    return response
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Password required' }, { status: 401 })
  }
  return loginPage()
}

export const config = {
  matcher: '/:path*',
}
