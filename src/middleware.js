import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

function isValidHttpUrl(value) {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export async function middleware(request) {
  const { pathname } = request.nextUrl
  const isProtectedDashboard =
    pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isProtectedSuperAdmin = pathname.startsWith('/superadmin/')

  const failSafeResponse = () => {
    if (isProtectedSuperAdmin) {
      const superLoginUrl = request.nextUrl.clone()
      superLoginUrl.pathname = '/superadmin'
      return NextResponse.redirect(superLoginUrl)
    }
    if (isProtectedDashboard) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next({ request })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const supabaseKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim()

  if (!isValidHttpUrl(supabaseUrl) || !supabaseKey) {
    console.error(
      '[middleware] Missing or invalid NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
    )
    return failSafeResponse()
  }

  let supabaseResponse = NextResponse.next({ request })

  const redirectWithCookies = (targetUrl) => {
    const redirectResponse = NextResponse.redirect(targetUrl)
    try {
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie.name, cookie.value, cookie)
      })
    } catch (cookieErr) {
      console.error('[middleware] Failed to copy cookies on redirect:', cookieErr)
    }
    return redirectResponse
  }

  try {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            )
            supabaseResponse = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            )
          } catch (cookieErr) {
            console.error('[middleware] Cookie update error:', cookieErr)
          }
        },
      },
    })

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    const authenticatedUser = userError ? null : user

    if (!authenticatedUser && isProtectedDashboard) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.searchParams.set('redirectTo', pathname)
      return redirectWithCookies(loginUrl)
    }

    if (isProtectedSuperAdmin) {
      if (!authenticatedUser) {
        const superLoginUrl = request.nextUrl.clone()
        superLoginUrl.pathname = '/superadmin'
        return redirectWithCookies(superLoginUrl)
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authenticatedUser.id)
        .single()

      if (profileError) {
        console.error(
          '[middleware] Failed to verify super_admin role:',
          profileError.message
        )
        const superLoginUrl = request.nextUrl.clone()
        superLoginUrl.pathname = '/superadmin'
        return redirectWithCookies(superLoginUrl)
      }

      if (!profile || profile.role !== 'super_admin') {
        const deniedUrl = request.nextUrl.clone()
        deniedUrl.pathname = '/superadmin'
        deniedUrl.searchParams.set('error', 'access_denied')
        return redirectWithCookies(deniedUrl)
      }
    }

    return supabaseResponse
  } catch (err) {
    console.error('[middleware] Unhandled error:', err)
    return failSafeResponse()
  }
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|eot)$).*)',
  ],
}
