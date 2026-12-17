// app/api/auth/google/route.ts
// GET -> redirect to Google sign-in (rmu.ac.th accounts only)
import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { GOOGLE_DOMAIN, STATE_COOKIE, redirectUri, loginErrorUrl } from '@/lib/google-oauth';
import { safeRedirect } from '@/lib/login';

export async function GET(request: NextRequest) {
  const redirect = safeRedirect(request.nextUrl.searchParams.get('redirect'));
  console.log('[GoogleAuth][GET] START', { redirect });
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('[GoogleAuth][GET] ERROR missing GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET');
    return NextResponse.redirect(loginErrorUrl(request, 'unavailable'));
  }

  const state = randomBytes(16).toString('hex');
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    hd: GOOGLE_DOMAIN, // hint only; the callback enforces the domain
    prompt: 'select_account',
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, JSON.stringify({ state, redirect }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  console.log('[GoogleAuth][GET] END redirect to Google');
  return res;
}
