import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { isAdminAuthenticated } from '#lib/server/auth';
import { findUserByAccessKey, findUserByToken } from '#lib/server/users';

function invitePath(slug: string, accessKey: string) {
	return `/meghivo/${slug}--${accessKey}`;
}

function parseInviteKey(pathKey: string): { accessKey: string | null } {
	const delimiterIndex = pathKey.lastIndexOf('--');
	if (delimiterIndex <= 0 || delimiterIndex === pathKey.length - 2) {
		return { accessKey: null };
	}
	return {
		accessKey: pathKey.slice(delimiterIndex + 2)
	};
}

export const handle: Handle = async ({ event, resolve }) => {
	const queryToken = event.url.searchParams.get('token');
	if (queryToken && event.request.method === 'GET') {
		const userFromToken = findUserByToken(queryToken);
		redirect(303, userFromToken ? invitePath(userFromToken.slug, userFromToken.accessKey) : `/meghivo/${queryToken}`);
	}

	const tokenMatch = event.url.pathname.match(/^\/meghivo\/([^/]+)$/);
	const inviteKey = tokenMatch?.[1] ?? null;
	const parsed = inviteKey ? parseInviteKey(inviteKey) : { accessKey: null };
	const userByAccessKey = parsed.accessKey ? findUserByAccessKey(parsed.accessKey) : null;
	const userByToken = !userByAccessKey && inviteKey ? findUserByToken(inviteKey) : null;

	if (inviteKey && userByAccessKey) {
		const canonicalPath = invitePath(userByAccessKey.slug, userByAccessKey.accessKey);
		if (event.url.pathname !== canonicalPath) {
			redirect(303, canonicalPath);
		}
	}

	if (inviteKey && userByToken) {
		redirect(303, invitePath(userByToken.slug, userByToken.accessKey));
	}

	event.locals.user = userByAccessKey ?? null;
	event.locals.isAdmin = isAdminAuthenticated(event.cookies);
	return resolve(event);
};
