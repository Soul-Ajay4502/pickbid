import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, adminConfigured, createAdminSession, verifyAdminCredentials } from '@/lib/adminAuth';
import { withinRateLimit, clientIp } from '@/lib/rateLimit';

// The credential check must see the real request every time — never cached.
export const dynamic = 'force-dynamic';

/**
 * Throttle login attempts. This is a single-credential door, so a slow-drip
 * guess is the realistic attack: a few tries per IP, and a platform-wide cap so
 * spreading the guesses over many IPs doesn't help either. Every attempt
 * counts, successful ones included; the owner logs in a handful of times a day.
 */
const ATTEMPTS_PER_IP = 6;
const ATTEMPTS_OVERALL = 60;
const WINDOW_SECONDS = 10 * 60;

export async function POST(request: NextRequest) {
  try {
    if (!adminConfigured()) {
      console.error('Admin login attempted but ADMIN_EMAIL / ADMIN_PASSWORD are not set');
      return NextResponse.json({ error: 'Admin access is not configured' }, { status: 503 });
    }

    const [perIp, overall] = await Promise.all([
      withinRateLimit('admin-login', clientIp(request), ATTEMPTS_PER_IP, WINDOW_SECONDS),
      withinRateLimit('admin-login', 'all', ATTEMPTS_OVERALL, WINDOW_SECONDS),
    ]);
    if (!perIp || !overall) {
      return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const { email, password } = await request.json();
    if (!(await verifyAdminCredentials(email, password))) {
      // Deliberately vague: never reveal which half was wrong.
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const { token, maxAge } = await createAdminSession();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge,
    });
    return response;
  } catch (error) {
    console.error('Admin login failed:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
