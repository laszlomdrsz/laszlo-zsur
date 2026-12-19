import { db } from './db';
import { HELP_COLUMNS, type Attendance, type HelpRole } from './users';

export type Companion = {
	id: number;
	name: string;
	salutation: string;
	fullName: string;
	attendance: Attendance | null;
	sleepover: Attendance | null;
	helpKitchen: boolean;
	helpHost: boolean;
	helpContact: boolean;
	helpDecor: boolean;
	filmCameraEdit: boolean;
	filmStoryDirect: boolean;
};

type CompanionRow = Omit<
	Companion,
	'helpKitchen' | 'helpHost' | 'helpContact' | 'helpDecor' | 'filmCameraEdit' | 'filmStoryDirect'
> & {
	helpKitchen: number;
	helpHost: number;
	helpContact: number;
	helpDecor: number;
	filmCameraEdit: number;
	filmStoryDirect: number;
};

export function listCompanions(userId: number): Companion[] {
	const rows = db
		.prepare(
			`SELECT id, name, salutation, full_name AS fullName, attendance, sleepover,
				help_kitchen AS helpKitchen,
				help_host AS helpHost,
				help_contact AS helpContact,
				help_decor AS helpDecor,
				film_camera_edit AS filmCameraEdit,
				film_story_direct AS filmStoryDirect
			FROM companions WHERE user_id = ? ORDER BY id`
		)
		.all(userId) as CompanionRow[];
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

export function createCompanion(userId: number, name: string) {
	db.prepare('INSERT INTO companions (user_id, name) VALUES (?, ?)').run(userId, name);
}

function displayName(salutation: string, fullName: string): string {
	const fromSalutation = salutation.trim();
	if (fromSalutation.length > 0) return fromSalutation;
	const fromFullName = fullName.trim();
	return fromFullName.length > 0 ? fromFullName : 'Résztvevő';
}

export function createCompanionForInvite(userId: number, salutation: string, fullName: string) {
	db.prepare(
		'INSERT INTO companions (user_id, name, salutation, full_name) VALUES (?, ?, ?, ?)'
	).run(userId, displayName(salutation, fullName), salutation, fullName);
}

export function replaceCompanionsForInvite(
	userId: number,
	companions: Array<{ salutation: string; fullName: string }>
) {
	const removeStatement = db.prepare('DELETE FROM companions WHERE user_id = ?');
	const addStatement = db.prepare(
		'INSERT INTO companions (user_id, name, salutation, full_name) VALUES (?, ?, ?, ?)'
	);
	const tx = db.transaction((rows: Array<{ salutation: string; fullName: string }>) => {
		removeStatement.run(userId);
		for (const row of rows) {
			addStatement.run(userId, displayName(row.salutation, row.fullName), row.salutation, row.fullName);
		}
	});
	tx(companions);
}

// A userId-t is ellenőrzi, így csak a saját társaidat lehet törölni vagy módosítani.
export function deleteCompanion(userId: number, id: number): boolean {
	const result = db
		.prepare('DELETE FROM companions WHERE id = ? AND user_id = ?')
		.run(id, userId);
	return result.changes > 0;
}

export function updateCompanionName(userId: number, id: number, name: string): boolean {
	const result = db
		.prepare(
			"UPDATE companions SET name = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
		)
		.run(name, id, userId);
	return result.changes > 0;
}

export function updateCompanionIdentity(
	userId: number,
	id: number,
	salutation: string,
	fullName: string
): boolean {
	const result = db
		.prepare(
			`UPDATE companions
			SET salutation = ?, full_name = ?, name = ?, updated_at = datetime('now')
			WHERE id = ? AND user_id = ?`
		)
		.run(salutation, fullName, displayName(salutation, fullName), id, userId);
	return result.changes > 0;
}

export function deleteCompanionForInvite(userId: number, companionId: number): boolean {
	const result = db
		.prepare('DELETE FROM companions WHERE id = ? AND user_id = ?')
		.run(companionId, userId);
	return result.changes > 0;
}

export function updateCompanionAttendance(
	userId: number,
	id: number,
	attendance: Attendance
): boolean {
	const result = db
		.prepare(
			"UPDATE companions SET attendance = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
		)
		.run(attendance, id, userId);
	return result.changes > 0;
}

export function updateCompanionSleepover(userId: number, id: number, sleepover: Attendance): boolean {
	const result = db
		.prepare(
			"UPDATE companions SET sleepover = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?"
		)
		.run(sleepover, id, userId);
	return result.changes > 0;
}

export function updateCompanionHelp(
	userId: number,
	id: number,
	role: HelpRole,
	selected: boolean
): boolean {
	const result = db
		.prepare(
			`UPDATE companions SET ${HELP_COLUMNS[role]} = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
		)
		.run(Number(selected), id, userId);
	return result.changes > 0;
}
