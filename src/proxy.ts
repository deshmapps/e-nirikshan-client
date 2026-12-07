import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Add paths that require authentication here
const protectedPaths = [
  '/dashboard',
  '/settings',
  '/users',
  '/reports'
]

// Add paths that are only for non-authenticated users
const authPaths = [
  '/login',
  '/register',
  '/forgot-password'
]

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // Example of client-side token check. In a real app with Next.js App Router,
  // it's highly recommended to use HttpOnly cookies for auth tokens
  // so they can be read on the server during SSR.
  // For this template, we'll check for a hypothetical cookie named 'auth-token'
  // Alternatively, the actual protection will happen at the component level
  // or via API route wrappers if using local storage.
  
  const token = request.cookies.get('auth-token')?.value
  
  const isProtectedPath = protectedPaths.some(path => pathname.startsWith(path))
  const isAuthPath = authPaths.some(path => pathname.startsWith(path))

  // If it's a protected path and there's no token, redirect to login
  if (isProtectedPath && !token) {
    // Uncomment this when you actually implement cookies for auth
    // const loginUrl = new URL('/login', request.url)
    // loginUrl.searchParams.set('from', pathname)
    // return NextResponse.redirect(loginUrl)
    return NextResponse.next()
  }

  // If it's an auth path and there is a token, redirect to dashboard
  if (isAuthPath && token) {
    // Uncomment when cookies are implemented
    // return NextResponse.redirect(new URL('/dashboard', request.url))
    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
