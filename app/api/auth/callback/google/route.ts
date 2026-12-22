// app/api/auth/callback/google/route.ts
// GET -> Google redirects here with ?code&state; exchange the code, find or create the user, start the session
import { NextRequest, NextResponse } from 'next/server';
import { GOOGLE_DOMAIN, STATE_COOKIE, redirectUri, loginErrorUrl, findOrCreateGoogleUser } from '@/lib/google-oauth';
import { startSession, homeFor, sessionRole, safeRedirect } from '@/lib/login';

interface IdToken {
  iss: string; aud: string; exp: number; sub: string;
  email?: string; email_verified?: boolean; hd?: string; name?: string; picture?: string;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  console.log('[GoogleCallback][GET] START', { hasCode: params.has('code'), error: params.get('error') });
  const fail = (code: string, context?: object) => {
    console.error('[GoogleCallback][GET] ERROR', { code, ...context });
    const res = NextResponse.redirect(loginErrorUrl(request, code));
    res.cookies.delete(STATE_COOKIE);
    return res;
  };

  if (params.get('error')) return fail('cancelled', { googleError: params.get('error') });

  let saved: { state?: string; redirect?: string | null } = {};
  try { saved = JSON.parse(request.cookies.get(STATE_COOKIE)?.value ?? '{}'); } catch {}
  const code = params.get('code');
  if (!code || !saved.state || saved.state !== params.get('state')) return fail('expired');

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID!;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri(request),
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    console.log('[GoogleCallback][GET] token response', { status: tokenRes.status, hasIdToken: !!tokens.id_token, error: tokens.error });
    if (!tokenRes.ok || !tokens.id_token) return fail('failed', { status: tokenRes.status, error: tokens.error });

    // id_token came straight from Google's token endpoint over TLS, so its signature need not be re-checked (OIDC Core 3.1.3.7)
    const claims: IdToken = JSON.parse(Buffer.from(tokens.id_token.split('.')[1], 'base64url').toString());
    const email = claims.email?.toLowerCase();
    if (
      claims.aud !== clientId ||
      !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
      claims.exp * 1000 < Date.now()
    ) return fail('failed', { reason: 'invalid id_token claims' });
    if (!email || !claims.email_verified || claims.hd !== GOOGLE_DOMAIN || !email.endsWith(`@${GOOGLE_DOMAIN}`)) {
      return fail('domain', { email });
    }

    const user = await findOrCreateGoogleUser(email, claims);
    if (!user) return fail('not_registered', { email });

    const target = (user.approved && user.role === 'STUDENT' && safeRedirect(saved.redirect)) || homeFor(sessionRole(user));
    const res = await startSession(user, NextResponse.redirect(new URL(target, loginErrorUrl(request, '').origin)));
    res.cookies.delete(STATE_COOKIE);
    console.log('[GoogleCallback][GET] END', { userId: user.id, role: user.role, target });
    return res;
  } catch (error) {
    return fail('failed', { error });
  }
}
