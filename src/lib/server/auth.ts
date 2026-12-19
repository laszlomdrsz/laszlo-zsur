import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/env';
import { createHash, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'admin_session';

const ONE_DAY = 60 * 60 * 24;

function adminCookieValue(password: string): string {
	return createHash('sha256').update(`admin:${password}`).digest('hex');
}

export function getAdminPassword(): string | null {
	const value = (process.env.ADMIN_PASSWORD ?? '').trim();
	return value.length > 0 ? value : null;
}

export function setAdminCookie(cookies: Cookies, password: string) {
	cookies.set(ADMIN_COOKIE, adminCookieValue(password), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: ONE_DAY
	});
}

export function clearAdminCookie(cookies: Cookies) {
	cookies.delete(ADMIN_COOKIE, { path: '/' });
}

export function isAdminAuthenticated(cookies: Cookies): boolean {
	const adminPassword = getAdminPassword();
	const cookieValue = cookies.get(ADMIN_COOKIE);
	if (!adminPassword || !cookieValue) {
		return false;
	}

	const expected = adminCookieValue(adminPassword);
	const cookieBuffer = Buffer.from(cookieValue);
	const expectedBuffer = Buffer.from(expected);
	if (cookieBuffer.length !== expectedBuffer.length) {
		return false;
	}
	return timingSafeEqual(cookieBuffer, expectedBuffer);
}
