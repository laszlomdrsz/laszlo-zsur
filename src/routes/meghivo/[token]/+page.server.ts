import { error } from '@sveltejs/kit';
import { load as rootLoad, actions } from '../../+page.server';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	if (!event.locals.user) {
		error(404, 'Invite not found');
	}
	// The root loader is typed for the '/' route; it only reads `locals`, so the route id difference is harmless.
	return rootLoad(event as unknown as Parameters<typeof rootLoad>[0]);
};

export { actions };

