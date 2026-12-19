import { error, fail, type ServerLoadEvent } from '@sveltejs/kit';
import {
	ATTENDANCE_OPTIONS,
	getLoveTapTotalCount,
	incrementLoveTapCount,
	listDressUpCounts,
	listCommunityNotes,
	listRoleSignups,
	listPublicInvitees,
	listPublicSleepoverInvitees,
	updateActivitiesNotes,
	updateDressUpChoices,
	updateFoodNotes,
	updateParticipantAttendance,
	updateParticipantHelp,
	updateParticipantSchedule,
	updateParticipantSleepover,
	updateRulesAccepted,
	type Attendance
} from '#lib/server/users';
import type { Actions } from './$types';

const MAX_FOOD_TEXT_LENGTH = 4000;
const NOT_LOGGED_IN = 'Ehhez az oldalhoz személyes meghívólink szükséges.';
const UNKNOWN_ARRIVAL_HOUR = 13;
const UNKNOWN_DEPARTURE_HOUR = 39;

function readId(data: FormData, key = 'participantId'): number | null {
	const id = Number(data.get(key));
	return Number.isInteger(id) && id > 0 ? id : null;
}

function readAttendance(data: FormData): Attendance | null {
	const value = String(data.get('attendance') ?? '');
	return (ATTENDANCE_OPTIONS as readonly string[]).includes(value) ? (value as Attendance) : null;
}

function readHourValue(data: FormData, key: 'arrivalHour' | 'departureHour'): number | null {
	const value = String(data.get(key) ?? '').trim();
	if (!value) return null;
	const hour = Number(value);
	if (!Number.isInteger(hour) || hour < UNKNOWN_ARRIVAL_HOUR || hour > UNKNOWN_DEPARTURE_HOUR) return null;
	return hour;
}

function readLongText(data: FormData, key: 'mainDish' | 'otherFood' | 'activitiesNotes'): string | null {
	const value = String(data.get(key) ?? '').trim();
	return value.length <= MAX_FOOD_TEXT_LENGTH ? value : null;
}

function readDressUpChoices(data: FormData): string | null {
	const value = String(data.get('dressUpChoices') ?? '').trim();
	return /^[01]{3}$/.test(value) ? value : null;
}

function readRulesAccepted(data: FormData): boolean | null {
	const value = String(data.get('accepted') ?? '').trim();
	if (value === '1') return true;
	if (value === '0') return false;
	return null;
}

const loadInvitePage = ({ locals }: ServerLoadEvent) => ({
	user: locals.user,
	loveTapTotal: getLoveTapTotalCount(),
	communityNotes: locals.user
		? listCommunityNotes(locals.user.id)
		: { mainDish: [], otherFood: [], activitiesNotes: [] },
	dressUpCounts: locals.user
		? listDressUpCounts(locals.user.id)
		: { beoltozom: 0, kioltozom: 0, feloltozom: 0 },
	roleSignups: locals.user
		? listRoleSignups(locals.user.id)
		: {
				kitchen: [],
				host: [],
				contact: [],
				decor: [],
				filmCameraEdit: [],
				filmStoryDirect: []
			},
	publicInvitees: locals.user ? listPublicInvitees(locals.user.id) : [],
	publicSleepoverInvitees: locals.user ? listPublicSleepoverInvitees(locals.user.id) : []
});

export const load = (event: ServerLoadEvent) => {
	if (!event.locals.user) {
		error(404, 'Invite not found');
	}
	return loadInvitePage(event);
};

export const actions: Actions = {
	register: async () => fail(403, { error: NOT_LOGGED_IN }),
	saveName: async () => fail(403, { error: 'A résztvevők adatait az admin felületen tudod módosítani.' }),
	addCompanion: async () => fail(403, { error: 'A résztvevőket az admin felületen tudod módosítani.' }),
	saveCompanionName: async () => fail(403, { error: 'A résztvevők adatait az admin felületen tudod módosítani.' }),
	removeCompanion: async () => fail(403, { error: 'A résztvevőket az admin felületen tudod módosítani.' }),
	saveCompanionAttendance: async () => fail(403, { error: 'Ez az űrlap már nem támogatott.' }),
	saveCompanionSleepover: async () => fail(403, { error: 'Ez az űrlap már nem támogatott.' }),

	saveAttendance: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const participantId = readId(data);
		const attendance = readAttendance(data);
		if (!participantId || !attendance || !updateParticipantAttendance(locals.user.id, participantId, attendance)) {
			return fail(400, { error: 'Nem sikerült menteni a részvételt.' });
		}

		return { attendanceSaved: true };
	},

	saveSleepover: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const participantId = readId(data);
		const sleepover = readAttendance(data);
		if (!participantId || !sleepover || !updateParticipantSleepover(locals.user.id, participantId, sleepover)) {
			return fail(400, { error: 'Nem sikerült menteni az ottalvást.' });
		}

		return { sleepoverSaved: true };
	},

	saveSchedule: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const participantId = readId(data);
		const rawArrivalHour = readHourValue(data, 'arrivalHour');
		const rawDepartureHour = readHourValue(data, 'departureHour');
		if (!participantId) {
			return fail(400);
		}
		if (rawArrivalHour === null || rawDepartureHour === null) {
			return fail(400, { error: 'Állíts be egy érkezési és távozási időpontot.' });
		}
		const arrivalHour = rawArrivalHour === UNKNOWN_ARRIVAL_HOUR ? null : rawArrivalHour;
		const departureHour = rawDepartureHour === UNKNOWN_DEPARTURE_HOUR ? null : rawDepartureHour;
		if (arrivalHour !== null && departureHour !== null && arrivalHour >= departureHour) {
			return fail(400, { error: 'A távozásnak később kell lennie, mint az érkezés.' });
		}

		const saved = updateParticipantSchedule(
			locals.user.id,
			participantId,
			arrivalHour === null ? null : String(arrivalHour),
			departureHour === null ? null : String(departureHour)
		);
		if (!saved) {
			return fail(400);
		}

		return { scheduleSaved: true };
	},

	saveFood: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const mainDish = readLongText(data, 'mainDish');
		const otherFood = readLongText(data, 'otherFood');
		if (mainDish === null || otherFood === null) {
			return fail(400, { error: `A szöveg legfeljebb ${MAX_FOOD_TEXT_LENGTH} karakter lehet.` });
		}

		updateFoodNotes(locals.user.id, mainDish, otherFood);
		return { foodSaved: true };
	},

	saveActivities: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const activitiesNotes = readLongText(data, 'activitiesNotes');
		if (activitiesNotes === null) {
			return fail(400, { error: `A szöveg legfeljebb ${MAX_FOOD_TEXT_LENGTH} karakter lehet.` });
		}

		updateActivitiesNotes(locals.user.id, activitiesNotes);
		return { activitiesSaved: true };
	},

	saveDressUp: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const dressUpChoices = readDressUpChoices(data);
		if (dressUpChoices === null) {
			return fail(400, { error: 'Érvénytelen öltözködés választás.' });
		}

		updateDressUpChoices(locals.user.id, dressUpChoices);
		return { dressUpSaved: true };
	},

	saveLoveTap: async ({ locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		incrementLoveTapCount(locals.user.id);
		const loveTapCount = getLoveTapTotalCount();
		return { loveTapSaved: true, loveTapCount };
	},

	saveRulesAcceptance: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const accepted = readRulesAccepted(data);
		if (accepted === null) {
			return fail(400, { error: 'Érvénytelen szabály-elfogadás érték.' });
		}

		updateRulesAccepted(locals.user.id, accepted);
		return { rulesSaved: true };
	},

	saveHelp: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: NOT_LOGGED_IN });
		}

		const data = await request.formData();
		const participantId = readId(data);
		const role = String(data.get('role') ?? '');
		if (
			role !== 'kitchen' &&
			role !== 'host' &&
			role !== 'contact' &&
			role !== 'decor' &&
			role !== 'filmCameraEdit' &&
			role !== 'filmStoryDirect'
		) {
			return fail(400, { error: 'Ismeretlen szerep.' });
		}

		if (!participantId) {
			return fail(400, { error: 'Hiányzó résztvevő.' });
		}

		const selected = data.get('selected') === 'on';
		if (!updateParticipantHelp(locals.user.id, participantId, role, selected)) {
			return fail(400, { error: 'Nem sikerült menteni a segítséget.' });
		}
		return { helpSaved: true };
	}
};
