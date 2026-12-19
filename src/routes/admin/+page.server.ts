import { fail, redirect } from '@sveltejs/kit';
import { clearAdminCookie, getAdminPassword, setAdminCookie } from '#lib/server/auth';
import {
	createInvite,
	deleteInvite as deleteInviteById,
	getAdminWarningSettings,
	listInviteChangeBatches,
	listInvitesForAdmin,
	saveAdminWarningSettings,
	saveInvite
} from '#lib/server/users';
import type { Actions, PageServerLoad } from './$types';

const MAX_TEXT_LENGTH = 120;
const MAX_WARNING_TEXT_LENGTH = 800;
const LOGIN_ERROR = 'Hibás jelszó.';
const DEFAULT_CHANGE_EVENTS_LIMIT = 15;
const MAX_CHANGE_EVENTS_LIMIT = 30000;
const CHANGE_EVENTS_STEP = 15;
type AdminTab = 'invites' | 'timeline' | 'foods' | 'activity' | 'changes';
type ChangeWindow = 'today' | 'yesterday' | 'last7' | 'older';
const DEFAULT_CHANGE_MERGE_MINUTES = 1440;
const CHANGE_MERGE_MINUTES_OPTIONS = [10, 30, 60, 120, 1440] as const;

function readAdminTab(value: string | null): AdminTab {
	if (
		value === 'invites' ||
		value === 'timeline' ||
		value === 'foods' ||
		value === 'activity' ||
		value === 'changes'
	) {
		return value;
	}
	return 'invites';
}

function readChangeWindow(value: string | null): ChangeWindow {
	if (value === 'today' || value === 'yesterday' || value === 'last7' || value === 'older') {
		return value;
	}
	return 'today';
}

function readChangeMergeMinutes(value: string | null): number {
	const parsed = Number(value ?? '');
	if (!Number.isInteger(parsed)) return DEFAULT_CHANGE_MERGE_MINUTES;
	return CHANGE_MERGE_MINUTES_OPTIONS.includes(parsed as (typeof CHANGE_MERGE_MINUTES_OPTIONS)[number])
		? parsed
		: DEFAULT_CHANGE_MERGE_MINUTES;
}

function startOfDay(offsetDays = 0): Date {
	const day = new Date();
	day.setHours(0, 0, 0, 0);
	day.setDate(day.getDate() + offsetDays);
	return day;
}

function getChangeWindowRange(window: ChangeWindow): { since: Date | null; until: Date | null } {
	const todayStart = startOfDay(0);
	const tomorrowStart = startOfDay(1);
	const yesterdayStart = startOfDay(-1);
	const last7Start = startOfDay(-7);

	if (window === 'today') {
		return { since: todayStart, until: tomorrowStart };
	}
	if (window === 'yesterday') {
		return { since: yesterdayStart, until: todayStart };
	}
	if (window === 'last7') {
		return { since: last7Start, until: tomorrowStart };
	}
	return { since: null, until: last7Start };
}

function readText(data: FormData, key: string, required = true): string | null {
	const value = String(data.get(key) ?? '').trim();
	if (!value) return required ? null : '';
	return value.length <= MAX_TEXT_LENGTH ? value : null;
}

function readId(data: FormData, key: string): number | null {
	const id = Number(data.get(key));
	return Number.isInteger(id) && id > 0 ? id : null;
}

function readWarningText(data: FormData, key: string): string | null {
	const value = String(data.get(key) ?? '').trim();
	return value.length <= MAX_WARNING_TEXT_LENGTH ? value : null;
}

function parseParticipants(data: FormData): Array<{ id: number | null; salutation: string; fullName: string }> | null {
	const ids = data.getAll('participantId').map((value) => Number(value));
	const salutations = data.getAll('participantSalutation').map((value) => String(value).trim());
	const fullNames = data.getAll('participantFullName').map((value) => String(value).trim());
	const maxLength = Math.max(salutations.length, fullNames.length);
	const participants: Array<{ id: number | null; salutation: string; fullName: string }> = [];

	for (let index = 0; index < maxLength; index += 1) {
		const salutation = salutations[index] ?? '';
		const fullName = fullNames[index] ?? '';

		if (!salutation && !fullName) continue;
		if (salutation.length > MAX_TEXT_LENGTH || fullName.length > MAX_TEXT_LENGTH) {
			return null;
		}

		const id = ids[index];
		participants.push({
			id: Number.isInteger(id) && id > 0 ? id : null,
			salutation: salutation || fullName,
			fullName: fullName || salutation
		});
	}

	return participants;
}

function requireAdmin(isAdmin: boolean) {
	return isAdmin ? null : fail(401, { error: 'Ehhez admin bejelentkezés szükséges.' });
}

export const load: PageServerLoad = ({ locals, url }) => {
	const activeTab = readAdminTab(url.searchParams.get('tab'));
	const changeWindow = readChangeWindow(url.searchParams.get('changeWindow'));
	const changeMergeMinutes = readChangeMergeMinutes(url.searchParams.get('changeMergeMinutes'));
	const parsedLimit = Number(url.searchParams.get('changeEventsLimit') ?? '');
	const normalizedLimit = Number.isInteger(parsedLimit)
		? Math.min(MAX_CHANGE_EVENTS_LIMIT, Math.max(CHANGE_EVENTS_STEP, parsedLimit))
		: DEFAULT_CHANGE_EVENTS_LIMIT;
	const shouldLoadInvites = locals.isAdmin && activeTab !== 'changes';
	const shouldLoadChangeBatches = locals.isAdmin && activeTab === 'changes';
	const windowRange = getChangeWindowRange(changeWindow);
	const changeBatchResult = shouldLoadChangeBatches
		? listInviteChangeBatches(normalizedLimit, windowRange.since, windowRange.until, changeMergeMinutes)
		: { batches: [], hasMore: false };

	return {
		isAdmin: locals.isAdmin,
		isConfigured: !!getAdminPassword(),
		origin: url.origin,
		activeTab,
		changeWindow,
		changeMergeMinutes,
		invites: shouldLoadInvites ? listInvitesForAdmin() : [],
		changeBatches: changeBatchResult.batches,
		hasMoreChangeBatches: changeBatchResult.hasMore,
		changeEventsLimit: normalizedLimit,
		nextChangeEventsLimit: Math.min(MAX_CHANGE_EVENTS_LIMIT, normalizedLimit + CHANGE_EVENTS_STEP),
		warningSettings:
			locals.isAdmin && activeTab === 'foods'
				? getAdminWarningSettings()
				: { customWarning: '' }
	};
};

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const configuredPassword = getAdminPassword();
		if (!configuredPassword) {
			return fail(500, { error: 'Hiányzik az ADMIN_PASSWORD környezeti változó.' });
		}

		const data = await request.formData();
		const password = String(data.get('password') ?? '');
		if (password !== configuredPassword) {
			return fail(401, { error: LOGIN_ERROR });
		}

		setAdminCookie(cookies, configuredPassword);
		redirect(303, '/admin');
	},

	logout: async ({ cookies }) => {
		clearAdminCookie(cookies);
		redirect(303, '/admin');
	},

	createInvite: async ({ request, locals }) => {
		const authError = requireAdmin(locals.isAdmin);
		if (authError) return authError;

		const data = await request.formData();
		const inviteLabel = readText(data, 'inviteLabel', false);
		const participants = parseParticipants(data);
		if (!participants || participants.length === 0) {
			return fail(400, { error: 'Legalább egy résztvevő kötelező.' });
		}
		if (participants.length > 1 && !inviteLabel) {
			return fail(400, { error: 'Több résztvevőnél a közös megnevezés kötelező.' });
		}
		const created = createInvite(inviteLabel ?? '', participants);
		return { inviteCreated: true, inviteCreatedId: created.id };
	},

	saveInvite: async ({ request, locals }) => {
		const authError = requireAdmin(locals.isAdmin);
		if (authError) return authError;

		const data = await request.formData();
		const inviteId = readId(data, 'inviteId');
		const inviteLabel = readText(data, 'inviteLabel', false);
		const participants = parseParticipants(data);
		if (!inviteId || !participants || participants.length === 0) {
			return fail(400, { error: 'Hiányzó vagy hibás mezők.' });
		}
		if (participants.length > 1 && !inviteLabel) {
			return fail(400, { error: 'Több résztvevőnél a közös megnevezés kötelező.' });
		}
		saveInvite(inviteId, inviteLabel ?? '', participants);
		return { inviteSaved: true };
	},

	deleteInvite: async ({ request, locals }) => {
		const authError = requireAdmin(locals.isAdmin);
		if (authError) return authError;

		const data = await request.formData();
		const inviteId = readId(data, 'inviteId');
		if (!inviteId) {
			return fail(400, { error: 'Hiányzó meghívó azonosító.' });
		}
		if (!deleteInviteById(inviteId)) {
			return fail(404, { error: 'A meghívó nem található vagy már törölve lett.' });
		}
		return { inviteDeleted: true };
	},

	saveWarningSettings: async ({ request, locals }) => {
		const authError = requireAdmin(locals.isAdmin);
		if (authError) return authError;

		const data = await request.formData();
		const customWarning = readWarningText(data, 'customWarning');
		if (customWarning === null) {
			return fail(400, { error: `Az egyedi figyelmeztetés legfeljebb ${MAX_WARNING_TEXT_LENGTH} karakter lehet.` });
		}

		saveAdminWarningSettings({ customWarning });
		redirect(303, '/admin?tab=foods');
	}
};
