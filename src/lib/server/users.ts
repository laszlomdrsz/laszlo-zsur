import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';

export const ATTENDANCE_OPTIONS = ['igen', 'nem', 'talan'] as const;
export type Attendance = (typeof ATTENDANCE_OPTIONS)[number];

export type HelpRole =
	| 'kitchen'
	| 'host'
	| 'contact'
	| 'decor'
	| 'filmCameraEdit'
	| 'filmStoryDirect';

export const HELP_COLUMNS: Record<HelpRole, string> = {
	kitchen: 'help_kitchen',
	host: 'help_host',
	contact: 'help_contact',
	decor: 'help_decor',
	filmCameraEdit: 'film_camera_edit',
	filmStoryDirect: 'film_story_direct'
};

const HELP_ROLE_LABELS: Record<HelpRole, string> = {
	kitchen: 'Konyhafőnök',
	host: 'Házigazdai segítő',
	contact: 'Kapcsolattartó',
	decor: 'Dekorációs segítő',
	filmCameraEdit: 'Operatőr és vágó',
	filmStoryDirect: 'Forgatókönyvíró és rendező'
};

export type Participant = {
	id: number;
	salutation: string;
	fullName: string;
	attendance: Attendance | null;
	arrivalHour: string | null;
	departureHour: string | null;
	sleepover: Attendance | null;
	helpKitchen: boolean;
	helpHost: boolean;
	helpContact: boolean;
	helpDecor: boolean;
	filmCameraEdit: boolean;
	filmStoryDirect: boolean;
};

export type User = {
	id: number;
	slug: string;
	accessKey: string;
	inviteLabel: string;
	mainDish: string;
	otherFood: string;
	activitiesNotes: string;
	dressUpChoices: string;
	loveTapCount: number;
	rulesAccepted: boolean;
	participants: Participant[];
};

export type InviteForAdmin = {
	id: number;
	slug: string;
	accessKey: string;
	inviteLabel: string;
	editToken: string | null;
	lastActivityAt: string | null;
	lastActivityTs: number;
	mainDish: string;
	otherFood: string;
	activitiesNotes: string;
	dressUpChoices: string;
	loveTapCount: number;
	rulesAccepted: boolean;
	participants: Array<{
		id: number;
		salutation: string;
		fullName: string;
		attendance: Attendance | null;
		arrivalHour: string | null;
		departureHour: string | null;
		sleepover: Attendance | null;
		helpKitchen: boolean;
		helpHost: boolean;
		helpContact: boolean;
		helpDecor: boolean;
		filmCameraEdit: boolean;
		filmStoryDirect: boolean;
	}>;
};

export type CommunityNotes = {
	mainDish: CommunityNoteEntry[];
	otherFood: CommunityNoteEntry[];
	activitiesNotes: CommunityNoteEntry[];
};
export type CommunityNoteEntry = {
	authors: Array<{ name: string; attendance: 'igen' | 'talan' | null }>;
	text: string;
};

export type RoleSignup = { name: string; attendance: Attendance | null };
export type RoleSignups = Record<HelpRole, RoleSignup[]>;
export type PublicInvitee = { name: string; attendance: Attendance | null };
export type PublicSleepoverInvitee = { name: string; sleepover: Attendance | null };
export type InviteChangeResult = { label: string; value: string; previousValue?: string };
export type InviteChangeBatch = {
	inviteId: number;
	inviteName: string;
	startedAt: string;
	lastModifiedAt: string;
	eventCount: number;
	inviteEventCount: number;
	participantEventCount: number;
	results: InviteChangeResult[];
};
export type InviteChangeBatchListResult = {
	batches: InviteChangeBatch[];
	hasMore: boolean;
};
export type AdminWarningSettings = {
	customWarning: string;
};
export type DressUpCounts = {
	beoltozom: number;
	kioltozom: number;
	feloltozom: number;
};
export type GlobalFoodDemandStats = {
	weightedPresentCount: number;
	weightedGuestHours: number;
	morningPresentCount: number;
};

type ParticipantRow = Omit<
	Participant,
	| 'helpKitchen'
	| 'helpHost'
	| 'helpContact'
	| 'helpDecor'
	| 'filmCameraEdit'
	| 'filmStoryDirect'
> & {
	helpKitchen: number;
	helpHost: number;
	helpContact: number;
	helpDecor: number;
	filmCameraEdit: number;
	filmStoryDirect: number;
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const slugTakenStmt = db.prepare('SELECT 1 FROM invites WHERE slug = ? LIMIT 1');
const slugTakenExceptStmt = db.prepare('SELECT 1 FROM invites WHERE slug = ? AND id != ? LIMIT 1');
const accessKeyTakenStmt = db.prepare('SELECT 1 FROM invites WHERE access_key = ? LIMIT 1');

function transliterateHungarian(value: string): string {
	return value
		.toLowerCase()
		.replace(/[áàâäãå]/g, 'a')
		.replace(/[éèêë]/g, 'e')
		.replace(/[íìîï]/g, 'i')
		.replace(/[óòôöőõ]/g, 'o')
		.replace(/[úùûüű]/g, 'u')
		.replace(/ç/g, 'c')
		.replace(/ñ/g, 'n');
}

function slugify(value: string): string {
	const cleaned = transliterateHungarian(value)
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.replace(/-{2,}/g, '-');
	return cleaned || 'meghivo';
}

function attendanceLabel(value: Attendance | null) {
	if (value === 'igen') return 'igen';
	if (value === 'talan') return 'talán';
	if (value === 'nem') return 'nem';
	return 'nem válaszolt';
}

function dressUpLabel(value: string) {
	if (!/^[01]{3}$/.test(value)) return 'nincs';
	const labels: string[] = [];
	if (value[0] === '1') labels.push('Beöltözés');
	if (value[1] === '1') labels.push('Kiöltözés');
	if (value[2] === '1') labels.push('Felöltözés');
	return labels.length > 0 ? labels.join(', ') : 'nincs';
}

function formatInviteText(value: string) {
	return value.replace(/\s+/g, ' ').trim() || '(üres)';
}

function participantDisplayName(fullName: string | null, salutation: string | null, participantId: number) {
	return (fullName ?? '').trim() || (salutation ?? '').trim() || `Résztvevő #${participantId}`;
}

function formatParticipantSchedule(arrivalHour: string | null, departureHour: string | null) {
	return `${arrivalHour ?? '—'} → ${departureHour ?? '—'}`;
}

function selectedHelpLabels(participant: {
	helpKitchen: number;
	helpHost: number;
	helpContact: number;
	helpDecor: number;
	filmCameraEdit: number;
	filmStoryDirect: number;
}) {
	const labels: string[] = [];
	if (participant.helpKitchen) labels.push(HELP_ROLE_LABELS.kitchen);
	if (participant.helpHost) labels.push(HELP_ROLE_LABELS.host);
	if (participant.helpContact) labels.push(HELP_ROLE_LABELS.contact);
	if (participant.helpDecor) labels.push(HELP_ROLE_LABELS.decor);
	if (participant.filmCameraEdit) labels.push(HELP_ROLE_LABELS.filmCameraEdit);
	if (participant.filmStoryDirect) labels.push(HELP_ROLE_LABELS.filmStoryDirect);
	return labels;
}

function isHelpRoleSelected(
	participant: {
		helpKitchen: number;
		helpHost: number;
		helpContact: number;
		helpDecor: number;
		filmCameraEdit: number;
		filmStoryDirect: number;
	},
	role: HelpRole
) {
	if (role === 'kitchen') return !!participant.helpKitchen;
	if (role === 'host') return !!participant.helpHost;
	if (role === 'contact') return !!participant.helpContact;
	if (role === 'decor') return !!participant.helpDecor;
	if (role === 'filmCameraEdit') return !!participant.filmCameraEdit;
	return !!participant.filmStoryDirect;
}

function recordInviteChange(
	inviteId: number,
	source: 'invite' | 'participant',
	participantId: number | null,
	results: InviteChangeResult[]
) {
	if (results.length === 0) return;
	db.prepare(
		`INSERT INTO invite_change_events (invite_id, participant_id, source, results_json)
		VALUES (?, ?, ?, ?)`
	).run(inviteId, participantId, source, JSON.stringify(results));
}

function chooseBaseName(inviteLabel: string, participants: Array<{ fullName: string }>) {
	if (participants.length === 1) {
		return participants[0].fullName || inviteLabel || 'meghivo';
	}
	return inviteLabel || participants.map((participant) => participant.fullName).join(' es ') || 'meghivo';
}

function isSlugTaken(slug: string, excludeInviteId?: number): boolean {
	if (excludeInviteId) {
		return !!slugTakenExceptStmt.get(slug, excludeInviteId);
	}
	return !!slugTakenStmt.get(slug);
}

function createUniqueSlug(baseName: string, excludeInviteId?: number): string {
	const base = slugify(baseName);
	if (!isSlugTaken(base, excludeInviteId)) {
		return base;
	}
	for (let suffix = 2; suffix <= 10_000; suffix += 1) {
		const candidate = `${base}-${suffix}`;
		if (!isSlugTaken(candidate, excludeInviteId)) {
			return candidate;
		}
	}
	return `${base}-${Date.now()}`;
}

function createUniqueAccessKey(): string {
	for (let attempt = 0; attempt < 30; attempt += 1) {
		const candidate = randomBytes(12).toString('hex');
		if (!accessKeyTakenStmt.get(candidate)) {
			return candidate;
		}
	}
	return `${randomBytes(12).toString('hex')}${randomBytes(4).toString('hex')}`;
}

function listParticipantsByInvite(inviteId: number): Participant[] {
	const rows = db
		.prepare(
			`SELECT id, salutation, full_name AS fullName, attendance,
				arrival_hour AS arrivalHour,
				departure_hour AS departureHour,
				sleepover,
				help_kitchen AS helpKitchen,
				help_host AS helpHost,
				help_contact AS helpContact,
				help_decor AS helpDecor,
				film_camera_edit AS filmCameraEdit,
				film_story_direct AS filmStoryDirect
			FROM invite_participants
			WHERE invite_id = ?
			ORDER BY sort_order, id`
		)
		.all(inviteId) as ParticipantRow[];
	return rows.map((row) => ({
		...row,
		helpKitchen: !!row.helpKitchen,
		helpHost: !!row.helpHost,
		helpContact: !!row.helpContact,
		helpDecor: !!row.helpDecor,
		filmCameraEdit: !!row.filmCameraEdit,
		filmStoryDirect: !!row.filmStoryDirect
	}));
}

function buildUserFromInvite(invite: {
	id: number;
	slug: string;
	accessKey: string;
	inviteLabel: string;
	mainDish: string;
	otherFood: string;
	activitiesNotes: string;
	dressUpChoices: string;
	loveTapCount: number;
	rulesAccepted: number;
}): User {
	return {
		...invite,
		rulesAccepted: !!invite.rulesAccepted,
		participants: listParticipantsByInvite(invite.id)
	};
}

function ensureInviteSlugs() {
	const invites = db
		.prepare(`SELECT id, invite_label AS inviteLabel FROM invites WHERE slug = ''`)
		.all() as Array<{ id: number; inviteLabel: string }>;
	const participantsStmt = db.prepare(
		`SELECT full_name AS fullName
		FROM invite_participants
		WHERE invite_id = ?
		ORDER BY sort_order, id`
	);
	const updateStmt = db.prepare(`UPDATE invites SET slug = ? WHERE id = ?`);

	for (const invite of invites) {
		const participants = participantsStmt.all(invite.id) as Array<{ fullName: string }>;
		const baseName = chooseBaseName(invite.inviteLabel, participants);
		const slug = createUniqueSlug(baseName, invite.id);
		updateStmt.run(slug, invite.id);
	}
}

function ensureInviteAccessKeys() {
	const invites = db
		.prepare(`SELECT id FROM invites WHERE access_key = ''`)
		.all() as Array<{ id: number }>;
	const updateStmt = db.prepare(`UPDATE invites SET access_key = ? WHERE id = ?`);

	for (const invite of invites) {
		updateStmt.run(createUniqueAccessKey(), invite.id);
	}
}

export function findUserBySlug(slug: string): User | null {
	const invite = db
		.prepare(
			`SELECT id, slug, access_key AS accessKey, invite_label AS inviteLabel, main_dish AS mainDish, other_food AS otherFood, activities_notes AS activitiesNotes, dress_up_choices AS dressUpChoices, love_tap_count AS loveTapCount, rules_accepted AS rulesAccepted
			FROM invites WHERE slug = ?`
		)
		.get(slug) as
		| {
				id: number;
				slug: string;
				accessKey: string;
				inviteLabel: string;
				mainDish: string;
				otherFood: string;
				activitiesNotes: string;
				dressUpChoices: string;
				loveTapCount: number;
				rulesAccepted: number;
		  }
		| undefined;
	if (!invite) return null;
	return buildUserFromInvite(invite);
}

export function findUserByAccessKey(accessKey: string): User | null {
	const invite = db
		.prepare(
			`SELECT id, slug, access_key AS accessKey, invite_label AS inviteLabel, main_dish AS mainDish, other_food AS otherFood, activities_notes AS activitiesNotes, dress_up_choices AS dressUpChoices, love_tap_count AS loveTapCount, rules_accepted AS rulesAccepted
			FROM invites WHERE access_key = ?`
		)
		.get(accessKey) as
		| {
				id: number;
				slug: string;
				accessKey: string;
				inviteLabel: string;
				mainDish: string;
				otherFood: string;
				activitiesNotes: string;
				dressUpChoices: string;
				loveTapCount: number;
				rulesAccepted: number;
		  }
		| undefined;
	if (!invite) return null;
	return buildUserFromInvite(invite);
}

export function findUserByToken(token: string): User | null {
	const invite = db
		.prepare(
			`SELECT id, slug, access_key AS accessKey, invite_label AS inviteLabel, main_dish AS mainDish, other_food AS otherFood, activities_notes AS activitiesNotes, dress_up_choices AS dressUpChoices, love_tap_count AS loveTapCount, rules_accepted AS rulesAccepted
			FROM invites WHERE token_hash = ?`
		)
		.get(hashToken(token)) as
		| {
				id: number;
				slug: string;
				accessKey: string;
				inviteLabel: string;
				mainDish: string;
				otherFood: string;
				activitiesNotes: string;
				dressUpChoices: string;
				loveTapCount: number;
				rulesAccepted: number;
		  }
		| undefined;
	if (!invite) return null;
	return buildUserFromInvite(invite);
}

type ParticipantInput = { id?: number | null; salutation: string; fullName: string };

// A meglévő résztvevők sorát frissíti (így a részvétel, ottalvás, időpont és szerepek megmaradnak),
// az újakat beszúrja, az űrlapból eltávolítottakat pedig törli.
function syncParticipants(inviteId: number, participants: ParticipantInput[]) {
	const existingIds = new Set(
		(
			db.prepare('SELECT id FROM invite_participants WHERE invite_id = ?').all(inviteId) as Array<{
				id: number;
			}>
		).map((row) => row.id)
	);
	const updateStatement = db.prepare(
		`UPDATE invite_participants
		SET salutation = ?, full_name = ?, sort_order = ?, updated_at = datetime('now')
		WHERE id = ? AND invite_id = ?`
	);
	const addStatement = db.prepare(
		`INSERT INTO invite_participants (invite_id, salutation, full_name, sort_order)
		VALUES (?, ?, ?, ?)`
	);
	const removeStatement = db.prepare('DELETE FROM invite_participants WHERE id = ? AND invite_id = ?');
	const tx = db.transaction((rows: ParticipantInput[]) => {
		rows.forEach((row, index) => {
			// A már felhasznált azonosító (pl. duplikált sor) újként kezelődik.
			if (row.id != null && existingIds.delete(row.id)) {
				updateStatement.run(row.salutation, row.fullName, index, row.id, inviteId);
			} else {
				addStatement.run(inviteId, row.salutation, row.fullName, index);
			}
		});
		for (const id of existingIds) {
			removeStatement.run(id, inviteId);
		}
	});
	tx(participants);
}

export function createInvite(
	inviteLabel: string,
	participants: Array<{ salutation: string; fullName: string }>
): { id: number; token: string; slug: string; accessKey: string } {
	const token = randomBytes(32).toString('base64url');
	const slug = createUniqueSlug(chooseBaseName(inviteLabel, participants));
	const accessKey = createUniqueAccessKey();
	const result = db
		.prepare(
			'INSERT INTO invites (invite_label, slug, access_key, token_hash, edit_token) VALUES (?, ?, ?, ?, ?)'
		)
		.run(inviteLabel, slug, accessKey, hashToken(token), token);
	const id = Number(result.lastInsertRowid);
	syncParticipants(id, participants);
	return { id, token, slug, accessKey };
}

export function saveInvite(
	id: number,
	inviteLabel: string,
	participants: ParticipantInput[]
) {
	db.prepare(
		"UPDATE invites SET invite_label = ?, updated_at = datetime('now') WHERE id = ?"
	).run(inviteLabel, id);
	syncParticipants(id, participants);
}

export function deleteInvite(id: number): boolean {
	const result = db.prepare('DELETE FROM invites WHERE id = ?').run(id);
	return result.changes > 0;
}

export function listInvitesForAdmin(): InviteForAdmin[] {
	const invites = db
		.prepare(
			`SELECT id, slug, access_key AS accessKey, invite_label AS inviteLabel, edit_token AS editToken,
				main_dish AS mainDish, other_food AS otherFood, activities_notes AS activitiesNotes, dress_up_choices AS dressUpChoices,
				love_tap_count AS loveTapCount, rules_accepted AS rulesAccepted,
				event_activity.lastActivityAt AS lastActivityAt,
				COALESCE(
					CAST(strftime('%s', event_activity.lastActivityAt) AS INTEGER),
					0
				) AS lastActivityTs
			FROM invites
			LEFT JOIN (
				SELECT invite_id AS inviteId, MAX(created_at) AS lastActivityAt
				FROM invite_change_events
				GROUP BY invite_id
			) AS event_activity ON event_activity.inviteId = invites.id
			ORDER BY id`
		)
		.all() as Array<{
		id: number;
		slug: string;
		accessKey: string;
		inviteLabel: string;
		editToken: string | null;
		mainDish: string | null;
		otherFood: string | null;
		activitiesNotes: string | null;
		dressUpChoices: string | null;
		loveTapCount: number;
		rulesAccepted: number;
		lastActivityAt: string | null;
		lastActivityTs: number;
	}>;

	const rows = db
		.prepare(
			`SELECT id, invite_id AS inviteId, salutation, full_name AS fullName, attendance, sleepover
			, arrival_hour AS arrivalHour, departure_hour AS departureHour,
			help_kitchen AS helpKitchen, help_host AS helpHost, help_contact AS helpContact, help_decor AS helpDecor,
			film_camera_edit AS filmCameraEdit, film_story_direct AS filmStoryDirect
			FROM invite_participants
			ORDER BY invite_id, sort_order, id`
		)
		.all() as Array<{
		id: number;
		inviteId: number;
		salutation: string;
		fullName: string;
		attendance: Attendance | null;
		arrivalHour: string | null;
		departureHour: string | null;
		sleepover: Attendance | null;
		helpKitchen: number;
		helpHost: number;
		helpContact: number;
		helpDecor: number;
		filmCameraEdit: number;
		filmStoryDirect: number;
	}>;

	const participantsMap = new Map<number, InviteForAdmin['participants']>();
	for (const row of rows) {
		const list = participantsMap.get(row.inviteId) ?? [];
		list.push({
			id: row.id,
			salutation: row.salutation,
			fullName: row.fullName,
			attendance: row.attendance,
			arrivalHour: row.arrivalHour,
			departureHour: row.departureHour,
			sleepover: row.sleepover,
			helpKitchen: !!row.helpKitchen,
			helpHost: !!row.helpHost,
			helpContact: !!row.helpContact,
			helpDecor: !!row.helpDecor,
			filmCameraEdit: !!row.filmCameraEdit,
			filmStoryDirect: !!row.filmStoryDirect
		});
		participantsMap.set(row.inviteId, list);
	}

	return invites.map((invite) => ({
		lastActivityAt: invite.lastActivityAt ?? null,
		lastActivityTs: Number(invite.lastActivityTs ?? 0),
		id: invite.id,
		slug: invite.slug,
		accessKey: invite.accessKey,
		inviteLabel: invite.inviteLabel,
		editToken: invite.editToken,
		mainDish: invite.mainDish ?? '',
		otherFood: invite.otherFood ?? '',
		activitiesNotes: invite.activitiesNotes ?? '',
		dressUpChoices: invite.dressUpChoices ?? '',
		loveTapCount: Number(invite.loveTapCount ?? 0),
		rulesAccepted: !!invite.rulesAccepted,
		participants: participantsMap.get(invite.id) ?? []
	}));
}

export function updateRulesAccepted(inviteId: number, accepted: boolean) {
	const row = db
		.prepare('SELECT rules_accepted AS rulesAccepted FROM invites WHERE id = ?')
		.get(inviteId) as { rulesAccepted: number } | undefined;
	if (!row) return;
	if (!!row.rulesAccepted === accepted) return;

	db.prepare(
		"UPDATE invites SET rules_accepted = ?, updated_at = datetime('now') WHERE id = ?"
	).run(Number(accepted), inviteId);
	const previousValue = row.rulesAccepted ? 'elfogadva' : 'nincs elfogadva';
	recordInviteChange(inviteId, 'invite', null, [
		{
			label: 'Szabály-elfogadás',
			value: accepted ? 'elfogadva' : 'nincs elfogadva',
			previousValue
		}
	]);
}

export function updateFoodNotes(inviteId: number, mainDish: string, otherFood: string) {
	const row = db
		.prepare('SELECT main_dish AS mainDish, other_food AS otherFood FROM invites WHERE id = ?')
		.get(inviteId) as { mainDish: string; otherFood: string } | undefined;
	if (!row) return;

	const normalizedMainDish = mainDish.trim();
	const normalizedOtherFood = otherFood.trim();
	const changedFields: InviteChangeResult[] = [];
	if ((row.mainDish ?? '').trim() !== normalizedMainDish) {
		changedFields.push({
			label: 'Főételek',
			value: formatInviteText(normalizedMainDish),
			previousValue: formatInviteText((row.mainDish ?? '').trim())
		});
	}
	if ((row.otherFood ?? '').trim() !== normalizedOtherFood) {
		changedFields.push({
			label: 'Finomságok',
			value: formatInviteText(normalizedOtherFood),
			previousValue: formatInviteText((row.otherFood ?? '').trim())
		});
	}
	if (changedFields.length === 0) return;

	db.prepare(
		"UPDATE invites SET main_dish = ?, other_food = ?, updated_at = datetime('now') WHERE id = ?"
	).run(mainDish, otherFood, inviteId);
	recordInviteChange(inviteId, 'invite', null, changedFields);
}

export function updateActivitiesNotes(inviteId: number, activitiesNotes: string) {
	const row = db
		.prepare('SELECT activities_notes AS activitiesNotes FROM invites WHERE id = ?')
		.get(inviteId) as { activitiesNotes: string } | undefined;
	if (!row) return;

	const normalizedActivitiesNotes = activitiesNotes.trim();
	if ((row.activitiesNotes ?? '').trim() === normalizedActivitiesNotes) return;

	db.prepare(
		"UPDATE invites SET activities_notes = ?, updated_at = datetime('now') WHERE id = ?"
	).run(activitiesNotes, inviteId);
	recordInviteChange(inviteId, 'invite', null, [
		{
			label: 'Aktivitások',
			value: formatInviteText(normalizedActivitiesNotes),
			previousValue: formatInviteText((row.activitiesNotes ?? '').trim())
		}
	]);
}

export function updateDressUpChoices(inviteId: number, dressUpChoices: string) {
	const row = db
		.prepare('SELECT dress_up_choices AS dressUpChoices FROM invites WHERE id = ?')
		.get(inviteId) as { dressUpChoices: string } | undefined;
	if (!row) return;
	if ((row.dressUpChoices ?? '') === dressUpChoices) return;

	db.prepare(
		"UPDATE invites SET dress_up_choices = ?, updated_at = datetime('now') WHERE id = ?"
	).run(dressUpChoices, inviteId);
	recordInviteChange(inviteId, 'invite', null, [
		{
			label: 'Öltözködés',
			value: dressUpLabel(dressUpChoices),
			previousValue: dressUpLabel(row.dressUpChoices ?? '')
		}
	]);
}

export function incrementLoveTapCount(inviteId: number): number {
	const previousRow = db
		.prepare('SELECT love_tap_count AS loveTapCount FROM invites WHERE id = ?')
		.get(inviteId) as { loveTapCount: number } | undefined;
	const previousValue = Number(previousRow?.loveTapCount ?? 0);
	db.prepare(
		'UPDATE invites SET love_tap_count = love_tap_count + 1, updated_at = datetime(\'now\') WHERE id = ?'
	).run(inviteId);
	const row = db
		.prepare('SELECT love_tap_count AS loveTapCount FROM invites WHERE id = ?')
		.get(inviteId) as { loveTapCount: number } | undefined;
	const loveTapCount = row?.loveTapCount ?? 0;
	recordInviteChange(inviteId, 'invite', null, [
		{ label: 'Szeretlek gomb', value: `${loveTapCount}`, previousValue: `${previousValue}` }
	]);
	return loveTapCount;
}

export function getLoveTapTotalCount(): number {
	const row = db
		.prepare('SELECT COALESCE(SUM(love_tap_count), 0) AS total FROM invites')
		.get() as { total: number } | undefined;
	return row?.total ?? 0;
}

export function updateParticipantAttendance(
	inviteId: number,
	participantId: number,
	attendance: Attendance
): boolean {
	const participant = db
		.prepare(
			`SELECT full_name AS fullName, salutation, attendance
			FROM invite_participants
			WHERE id = ? AND invite_id = ?`
		)
		.get(participantId, inviteId) as
		| { fullName: string | null; salutation: string | null; attendance: Attendance | null }
		| undefined;
	if (!participant) return false;
	if (participant.attendance === attendance) return false;

	const result = db
		.prepare(
			`UPDATE invite_participants
			SET attendance = ?, updated_at = datetime('now')
			WHERE id = ? AND invite_id = ?`
		)
		.run(attendance, participantId, inviteId);
	if (result.changes > 0) {
		recordInviteChange(inviteId, 'participant', participantId, [
			{
				label: `${participantDisplayName(participant.fullName, participant.salutation, participantId)} · Részvétel`,
				value: attendanceLabel(attendance),
				previousValue: attendanceLabel(participant.attendance)
			}
		]);
	}
	return result.changes > 0;
}

export function updateParticipantSleepover(
	inviteId: number,
	participantId: number,
	sleepover: Attendance
): boolean {
	const participant = db
		.prepare(
			`SELECT full_name AS fullName, salutation, sleepover
			FROM invite_participants
			WHERE id = ? AND invite_id = ?`
		)
		.get(participantId, inviteId) as
		| { fullName: string | null; salutation: string | null; sleepover: Attendance | null }
		| undefined;
	if (!participant) return false;
	if (participant.sleepover === sleepover) return false;

	const result = db
		.prepare(
			`UPDATE invite_participants
			SET sleepover = ?, updated_at = datetime('now')
			WHERE id = ? AND invite_id = ?`
		)
		.run(sleepover, participantId, inviteId);
	if (result.changes > 0) {
		recordInviteChange(inviteId, 'participant', participantId, [
			{
				label: `${participantDisplayName(participant.fullName, participant.salutation, participantId)} · Ottalvás`,
				value: attendanceLabel(sleepover),
				previousValue: attendanceLabel(participant.sleepover)
			}
		]);
	}
	return result.changes > 0;
}

export function updateParticipantSchedule(
	inviteId: number,
	participantId: number,
	arrivalHour: string | null,
	departureHour: string | null
): boolean {
	const participant = db
		.prepare(
			`SELECT full_name AS fullName, salutation, arrival_hour AS arrivalHour, departure_hour AS departureHour
			FROM invite_participants
			WHERE id = ? AND invite_id = ?`
		)
		.get(participantId, inviteId) as
		| {
				fullName: string | null;
				salutation: string | null;
				arrivalHour: string | null;
				departureHour: string | null;
		  }
		| undefined;
	if (!participant) return false;
	if (participant.arrivalHour === arrivalHour && participant.departureHour === departureHour) return false;

	const result = db
		.prepare(
			`UPDATE invite_participants
			SET arrival_hour = ?, departure_hour = ?, updated_at = datetime('now')
			WHERE id = ? AND invite_id = ?`
		)
		.run(arrivalHour, departureHour, participantId, inviteId);
	if (result.changes > 0) {
		recordInviteChange(inviteId, 'participant', participantId, [
			{
				label: `${participantDisplayName(participant.fullName, participant.salutation, participantId)} · Idő`,
				value: formatParticipantSchedule(arrivalHour, departureHour),
				previousValue: formatParticipantSchedule(participant.arrivalHour, participant.departureHour)
			}
		]);
	}
	return result.changes > 0;
}

export function updateParticipantHelp(
	inviteId: number,
	participantId: number,
	role: HelpRole,
	selected: boolean
): boolean {
	const participant = db
		.prepare(
			`SELECT full_name AS fullName, salutation,
				help_kitchen AS helpKitchen, help_host AS helpHost, help_contact AS helpContact, help_decor AS helpDecor,
				film_camera_edit AS filmCameraEdit, film_story_direct AS filmStoryDirect
			FROM invite_participants
			WHERE id = ? AND invite_id = ?`
		)
		.get(participantId, inviteId) as
		| {
				fullName: string | null;
				salutation: string | null;
				helpKitchen: number;
				helpHost: number;
				helpContact: number;
				helpDecor: number;
				filmCameraEdit: number;
				filmStoryDirect: number;
		  }
		| undefined;
	if (!participant) return false;
	if (isHelpRoleSelected(participant, role) === selected) return false;

	const result = db
		.prepare(
			`UPDATE invite_participants
			SET ${HELP_COLUMNS[role]} = ?, updated_at = datetime('now')
			WHERE id = ? AND invite_id = ? AND (attendance IS NULL OR attendance != 'nem')`
		)
		.run(Number(selected), participantId, inviteId);
	if (result.changes > 0) {
		const previousLabels = selectedHelpLabels(participant);
		const refreshedParticipant = db
			.prepare(
				`SELECT help_kitchen AS helpKitchen, help_host AS helpHost, help_contact AS helpContact, help_decor AS helpDecor,
					film_camera_edit AS filmCameraEdit, film_story_direct AS filmStoryDirect
				FROM invite_participants
				WHERE id = ?`
			)
			.get(participantId) as
			| {
					helpKitchen: number;
					helpHost: number;
					helpContact: number;
					helpDecor: number;
					filmCameraEdit: number;
					filmStoryDirect: number;
			  }
			| undefined;
		const selectedLabels = refreshedParticipant ? selectedHelpLabels(refreshedParticipant) : [];
		recordInviteChange(inviteId, 'participant', participantId, [
			{
				label: `${participantDisplayName(participant.fullName, participant.salutation, participantId)} · Segítség`,
				value: selectedLabels.length > 0 ? selectedLabels.join(', ') : 'nincs',
				previousValue: previousLabels.length > 0 ? previousLabels.join(', ') : 'nincs'
			}
		]);
	}
	return result.changes > 0;
}

export function listCommunityNotes(excludeInviteId: number): CommunityNotes {
	const rows = db
		.prepare(
			`SELECT invites.id AS inviteId, invites.main_dish AS mainDish, invites.other_food AS otherFood, invites.activities_notes AS activitiesNotes,
				invite_participants.full_name AS fullName, invite_participants.salutation AS salutation, invite_participants.attendance AS attendance
			FROM (
				SELECT id, main_dish, other_food, activities_notes, updated_at FROM invites
				WHERE id != ?
				ORDER BY updated_at DESC, id DESC
				LIMIT 200
			) AS invites
			LEFT JOIN invite_participants ON invite_participants.invite_id = invites.id
			ORDER BY invites.updated_at DESC, invites.id DESC, invite_participants.sort_order ASC, invite_participants.id ASC`
		)
		.all(excludeInviteId) as Array<{
		inviteId: number;
		mainDish: string | null;
		otherFood: string | null;
		activitiesNotes: string | null;
		fullName: string | null;
		salutation: string | null;
		attendance: string | null;
	}>;

	const invites = new Map<
		number,
		{
			mainDish: string;
			otherFood: string;
			activitiesNotes: string;
			people: Array<{ name: string; attendance: string | null }>;
		}
	>();
	for (const row of rows) {
		let invite = invites.get(row.inviteId);
		if (!invite) {
			invite = {
				mainDish: (row.mainDish ?? '').trim(),
				otherFood: (row.otherFood ?? '').trim(),
				activitiesNotes: (row.activitiesNotes ?? '').trim(),
				people: []
			};
			invites.set(row.inviteId, invite);
		}
		const name = (row.fullName ?? '').trim() || (row.salutation ?? '').trim();
		if (name) invite.people.push({ name, attendance: row.attendance });
	}

	const result: CommunityNotes = {
		mainDish: [],
		otherFood: [],
		activitiesNotes: []
	};

	for (const invite of invites.values()) {
		// Declined participants are hidden as authors; notes without any remaining author are hidden too.
		const authors: CommunityNoteEntry['authors'] = [];
		for (const person of invite.people) {
			if (person.attendance === 'nem') continue;
			authors.push({
				name: person.name,
				attendance: person.attendance === 'igen' || person.attendance === 'talan' ? person.attendance : null
			});
		}
		if (authors.length === 0) continue;

		if (invite.mainDish) result.mainDish.push({ authors, text: invite.mainDish });
		if (invite.otherFood) result.otherFood.push({ authors, text: invite.otherFood });
		if (invite.activitiesNotes) result.activitiesNotes.push({ authors, text: invite.activitiesNotes });
	}

	return result;
}

export function listRoleSignups(excludeInviteId: number): RoleSignups {
	const rows = db
		.prepare(
			`SELECT full_name AS fullName, attendance,
				help_kitchen AS kitchen,
				help_host AS host,
				help_contact AS contact,
				help_decor AS decor,
				film_camera_edit AS filmCameraEdit,
				film_story_direct AS filmStoryDirect
			FROM invite_participants
			WHERE invite_id != ? AND (attendance IS NULL OR attendance != 'nem')
			ORDER BY updated_at DESC, id DESC
			LIMIT 2000`
		)
		.all(excludeInviteId) as Array<{
		fullName: string | null;
		attendance: Attendance | null;
		kitchen: number;
		host: number;
		contact: number;
		decor: number;
		filmCameraEdit: number;
		filmStoryDirect: number;
	}>;

	const result: RoleSignups = {
		kitchen: [],
		host: [],
		contact: [],
		decor: [],
		filmCameraEdit: [],
		filmStoryDirect: []
	};

	for (const row of rows) {
		const fullName = (row.fullName ?? '').trim();
		if (!fullName) continue;
		const signup = { name: fullName, attendance: row.attendance };
		if (row.kitchen) result.kitchen.push(signup);
		if (row.host) result.host.push(signup);
		if (row.contact) result.contact.push(signup);
		if (row.decor) result.decor.push(signup);
		if (row.filmCameraEdit) result.filmCameraEdit.push(signup);
		if (row.filmStoryDirect) result.filmStoryDirect.push(signup);
	}

	return result;
}

export function listPublicInvitees(excludeInviteId: number): PublicInvitee[] {
	const rows = db
		.prepare(
			`SELECT full_name AS fullName, salutation, attendance
			FROM invite_participants
			WHERE invite_id != ?
			ORDER BY full_name COLLATE NOCASE ASC, salutation COLLATE NOCASE ASC, sort_order ASC, id ASC
			LIMIT 2000`
		)
		.all(excludeInviteId) as Array<{
		fullName: string | null;
		salutation: string | null;
		attendance: Attendance | null;
	}>;

	const result: PublicInvitee[] = [];
	for (const row of rows) {
		const fullName = (row.fullName ?? '').trim();
		const salutation = (row.salutation ?? '').trim();
		const name = fullName || salutation;
		if (!name) continue;
		result.push({ name, attendance: row.attendance });
	}
	return result;
}

export function listPublicSleepoverInvitees(excludeInviteId: number): PublicSleepoverInvitee[] {
	const rows = db
		.prepare(
			`SELECT full_name AS fullName, salutation, attendance, sleepover
			FROM invite_participants
			WHERE invite_id != ?
			ORDER BY full_name COLLATE NOCASE ASC, salutation COLLATE NOCASE ASC, sort_order ASC, id ASC
			LIMIT 2000`
		)
		.all(excludeInviteId) as Array<{
		fullName: string | null;
		salutation: string | null;
		attendance: Attendance | null;
		sleepover: Attendance | null;
	}>;

	const result: PublicSleepoverInvitee[] = [];
	for (const row of rows) {
		const fullName = (row.fullName ?? '').trim();
		const salutation = (row.salutation ?? '').trim();
		const name = fullName || salutation;
		if (!name) continue;
		const effectiveSleepover =
			row.attendance === 'nem'
				? 'nem'
				: row.attendance === 'talan' && row.sleepover === 'igen'
					? 'talan'
					: row.sleepover;
		result.push({ name, sleepover: effectiveSleepover });
	}
	return result;
}

function parseDbTimestamp(value: string): number | null {
	const normalized = value.trim();
	if (!normalized) return null;
	const timestamp = Date.parse(normalized.includes('T') ? normalized : `${normalized.replace(' ', 'T')}Z`);
	return Number.isFinite(timestamp) ? timestamp : null;
}

function toSqliteUtcDateTime(value: Date) {
	return value.toISOString().slice(0, 19).replace('T', ' ');
}

export function listInviteChangeBatches(
	maxEvents = 3000,
	since: Date | null = null,
	until: Date | null = null,
	batchWindowMinutes = 30
): InviteChangeBatchListResult {
	const maxBatches = Math.max(1, Math.floor(maxEvents));
	const MIN_SCAN_ROWS = 500;
	const MAX_SCAN_ROWS = 12_000;
	const SCAN_ROWS_PER_BATCH = 60;
	const scanRowLimit = Math.min(
		MAX_SCAN_ROWS,
		Math.max((maxBatches + 1) * SCAN_ROWS_PER_BATCH, MIN_SCAN_ROWS)
	);
	const inviteRows = db
		.prepare(
			`SELECT invites.id AS inviteId, invites.invite_label AS inviteLabel,
				GROUP_CONCAT(NULLIF(TRIM(COALESCE(invite_participants.full_name, invite_participants.salutation)), ''), ', ') AS participantNames
			FROM invites
			LEFT JOIN invite_participants ON invite_participants.invite_id = invites.id
			GROUP BY invites.id`
		)
		.all() as Array<{
		inviteId: number;
		inviteLabel: string | null;
		participantNames: string | null;
	}>;

	const inviteNames = new Map<number, string>();
	for (const row of inviteRows) {
		const participantNames = (row.participantNames ?? '').trim();
		const inviteLabel = (row.inviteLabel ?? '').trim();
		inviteNames.set(row.inviteId, participantNames || inviteLabel || `Meghívó #${row.inviteId}`);
	}

	const sinceValue = since ? toSqliteUtcDateTime(since) : null;
	const untilValue = until ? toSqliteUtcDateTime(until) : null;
	const whereParts: string[] = [];
	const params: Array<string | number> = [];
	if (sinceValue) {
		whereParts.push('created_at >= ?');
		params.push(sinceValue);
	}
	if (untilValue) {
		whereParts.push('created_at < ?');
		params.push(untilValue);
	}
	const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
	const rowsQuery = `SELECT inviteId, participantId, source, resultsJson, createdAt
		FROM (
			SELECT invite_id AS inviteId, participant_id AS participantId, source,
				results_json AS resultsJson, created_at AS createdAt, id AS eventId
			FROM invite_change_events
			${whereClause}
			ORDER BY created_at DESC, id DESC
			LIMIT ?
		)
		ORDER BY createdAt ASC, eventId ASC`;

	const rowsWithScanLimit = db.prepare(rowsQuery).all(...params, scanRowLimit + 1) as Array<{
		inviteId: number;
		participantId: number | null;
		source: 'invite' | 'participant';
		resultsJson: string;
		createdAt: string;
	}>;
	const hasMoreEvents = rowsWithScanLimit.length > scanRowLimit;
	const limitedRows = hasMoreEvents ? rowsWithScanLimit.slice(0, scanRowLimit) : rowsWithScanLimit;

	if (limitedRows.length === 0) {
		return { batches: [], hasMore: false };
	}

	const eventsByInvite = new Map<
		number,
		Array<{
			timestamp: number;
			source: 'invite' | 'participant';
			participantId: number | null;
			results: InviteChangeResult[];
		}>
	>();
	for (const row of limitedRows) {
		const timestamp = parseDbTimestamp(row.createdAt);
		if (timestamp === null) continue;

		let parsedResults: unknown = [];
		try {
			parsedResults = JSON.parse(row.resultsJson) as unknown;
		} catch {
			continue;
		}
		if (!Array.isArray(parsedResults)) continue;

		const results: InviteChangeResult[] = [];
		for (const result of parsedResults) {
			if (!result || typeof result !== 'object') continue;
			const labelValue = (result as { label?: unknown }).label;
			const valueValue = (result as { value?: unknown }).value;
			if (typeof labelValue !== 'string' || typeof valueValue !== 'string') continue;
			const previousValueValue = (result as { previousValue?: unknown }).previousValue;
			const label = labelValue.trim();
			if (!label) continue;
			const previousValue =
				typeof previousValueValue === 'string' ? previousValueValue.trim() || '(üres)' : undefined;
			results.push({ label, value: valueValue.trim() || '(üres)', previousValue });
		}
		if (results.length === 0) continue;

		const list = eventsByInvite.get(row.inviteId) ?? [];
		list.push({
			timestamp,
			source: row.source,
			participantId: row.participantId,
			results
		});
		eventsByInvite.set(row.inviteId, list);
	}

	const batchWindowMs = Math.max(1, Math.floor(batchWindowMinutes)) * 60 * 1000;
	const batches: InviteChangeBatch[] = [];

	for (const [inviteId, events] of eventsByInvite) {
		if (events.length === 0) continue;
		const inviteName = inviteNames.get(inviteId) ?? `Meghívó #${inviteId}`;

		let startedAt = events[0].timestamp;
		let lastModifiedAt = events[0].timestamp;
		let eventCount = 0;
		let inviteEventCount = 0;
		let participantEventCount = 0;
		let currentBatchEvents: Array<{ source: 'invite' | 'participant'; results: InviteChangeResult[] }> = [];

		const pushBatch = () => {
			if (eventCount === 0) return;
			const resultMap = new Map<string, { value: string; previousValue?: string }>();
			for (const batchEvent of currentBatchEvents) {
				for (const result of batchEvent.results) {
					const current = resultMap.get(result.label);
					if (!current) {
						resultMap.set(result.label, {
							value: result.value,
							previousValue: result.previousValue
						});
						continue;
					}
					resultMap.set(result.label, {
						value: result.value,
						previousValue: current.previousValue ?? result.previousValue
					});
				}
			}
			batches.push({
				inviteId,
				inviteName,
				startedAt: new Date(startedAt).toISOString(),
				lastModifiedAt: new Date(lastModifiedAt).toISOString(),
				eventCount,
				inviteEventCount,
				participantEventCount,
				results: Array.from(resultMap.entries()).map(([label, result]) => ({
					label,
					value: result.value,
					previousValue: result.previousValue
				}))
			});
		};

		for (const event of events) {
			if (event.timestamp - lastModifiedAt > batchWindowMs && eventCount > 0) {
				pushBatch();
				startedAt = event.timestamp;
				eventCount = 0;
				inviteEventCount = 0;
				participantEventCount = 0;
				currentBatchEvents = [];
			}

			lastModifiedAt = event.timestamp;
			eventCount += 1;
			if (event.source === 'invite') {
				inviteEventCount += 1;
			} else {
				participantEventCount += 1;
			}
			currentBatchEvents.push({ source: event.source, results: event.results });
		}

		pushBatch();
	}

	const filteredBatches = batches
		.filter((batch) => batch.results.length > 0)
		.sort((a, b) => Date.parse(b.lastModifiedAt) - Date.parse(a.lastModifiedAt));
	const hasMoreBatches = filteredBatches.length > maxBatches;
	return {
		batches: filteredBatches.slice(0, maxBatches),
		hasMore: hasMoreEvents || hasMoreBatches
	};
}

export function listDressUpCounts(excludeInviteId: number): DressUpCounts {
	const rows = db
		.prepare(
			`SELECT dress_up_choices AS dressUpChoices
			FROM invites
			WHERE id != ?
			ORDER BY updated_at DESC, id DESC
			LIMIT 200`
		)
		.all(excludeInviteId) as Array<{ dressUpChoices: string | null }>;

	const counts: DressUpCounts = {
		beoltozom: 0,
		kioltozom: 0,
		feloltozom: 0
	};

	for (const row of rows) {
		const value = (row.dressUpChoices ?? '').trim();
		if (!/^[01]{3}$/.test(value)) continue;
		if (value[0] === '1') counts.beoltozom += 1;
		if (value[1] === '1') counts.kioltozom += 1;
		if (value[2] === '1') counts.feloltozom += 1;
	}

	return counts;
}

export function getGlobalFoodDemandStats(): GlobalFoodDemandStats {
	const DEFAULT_ARRIVAL_HOUR = 16;
	const DEFAULT_DEPARTURE_HOUR = 24;
	const MORNING_HOUR = 30;
	const rows = db
		.prepare(
			`SELECT attendance, arrival_hour AS arrivalHour, departure_hour AS departureHour
			FROM invite_participants`
		)
		.all() as Array<{
		attendance: Attendance | null;
		arrivalHour: string | null;
		departureHour: string | null;
	}>;

	let weightedPresentCount = 0;
	let weightedGuestHours = 0;
	let morningPresentCount = 0;

	for (const row of rows) {
		if (row.attendance === 'nem') continue;
		const attendanceWeight = row.attendance === 'igen' ? 1 : row.attendance === 'talan' ? 0.55 : 0.4;
		const parsedArrival =
			row.arrivalHour && Number.isFinite(Number(row.arrivalHour)) ? Number(row.arrivalHour) : null;
		const parsedDeparture =
			row.departureHour && Number.isFinite(Number(row.departureHour)) ? Number(row.departureHour) : null;
		const arrival = parsedArrival ?? DEFAULT_ARRIVAL_HOUR;
		const departure = parsedDeparture ?? DEFAULT_DEPARTURE_HOUR;
		const duration = Math.max(2, Math.min(24, departure - arrival));

		weightedPresentCount += attendanceWeight;
		weightedGuestHours += duration * attendanceWeight;
		if (departure >= MORNING_HOUR) {
			morningPresentCount += attendanceWeight;
		}
	}

	return {
		weightedPresentCount,
		weightedGuestHours,
		morningPresentCount
	};
}

ensureInviteSlugs();
ensureInviteAccessKeys();

export function getAdminWarningSettings(): AdminWarningSettings {
	const row = db
		.prepare(`SELECT value FROM admin_settings WHERE key = 'custom_warning' LIMIT 1`)
		.get() as { value: string } | undefined;
	return {
		customWarning: row?.value ?? ''
	};
}

export function saveAdminWarningSettings(settings: AdminWarningSettings) {
	db.prepare(
		`INSERT INTO admin_settings (key, value, updated_at)
		VALUES ('custom_warning', ?, datetime('now'))
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
	).run(settings.customWarning.trim());
}

