import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const dbPath = process.env.DB_PATH ?? 'data/app.db';
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
	CREATE TABLE IF NOT EXISTS invites (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		invite_label TEXT NOT NULL DEFAULT '',
		slug TEXT NOT NULL DEFAULT '',
		access_key TEXT NOT NULL DEFAULT '',
		token_hash TEXT NOT NULL UNIQUE,
		edit_token TEXT,
		main_dish TEXT NOT NULL DEFAULT '',
		other_food TEXT NOT NULL DEFAULT '',
		activities_notes TEXT NOT NULL DEFAULT '',
		created_at TEXT NOT NULL DEFAULT (datetime('now')),
		updated_at TEXT NOT NULL DEFAULT (datetime('now'))
	)
`);

db.exec(`
	CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_slug_unique
	ON invites(slug)
	WHERE slug <> ''
`);

db.exec(`
	CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_access_key_unique
	ON invites(access_key)
	WHERE access_key <> ''
`);

db.exec(`
	CREATE TABLE IF NOT EXISTS invite_participants (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		invite_id INTEGER NOT NULL REFERENCES invites(id) ON DELETE CASCADE,
		salutation TEXT NOT NULL DEFAULT '',
		full_name TEXT NOT NULL DEFAULT '',
		sort_order INTEGER NOT NULL DEFAULT 0,
		attendance TEXT CHECK (attendance IN ('igen', 'nem', 'talan')),
		arrival_hour TEXT,
		departure_hour TEXT,
		sleepover TEXT CHECK (sleepover IN ('igen', 'nem', 'talan')),
		help_kitchen INTEGER NOT NULL DEFAULT 0,
		help_host INTEGER NOT NULL DEFAULT 0,
		help_contact INTEGER NOT NULL DEFAULT 0,
		help_decor INTEGER NOT NULL DEFAULT 0,
		film_camera_edit INTEGER NOT NULL DEFAULT 0,
		film_story_direct INTEGER NOT NULL DEFAULT 0,
		created_at TEXT NOT NULL DEFAULT (datetime('now')),
		updated_at TEXT NOT NULL DEFAULT (datetime('now'))
	)
`);

db.exec(`
	CREATE TABLE IF NOT EXISTS admin_settings (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL DEFAULT '',
		updated_at TEXT NOT NULL DEFAULT (datetime('now'))
	)
`);

db.exec(`
	CREATE TABLE IF NOT EXISTS invite_change_events (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		invite_id INTEGER NOT NULL REFERENCES invites(id) ON DELETE CASCADE,
		participant_id INTEGER REFERENCES invite_participants(id) ON DELETE SET NULL,
		source TEXT NOT NULL CHECK (source IN ('invite', 'participant')),
		results_json TEXT NOT NULL,
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	)
`);

db.exec(`
	CREATE INDEX IF NOT EXISTS idx_invite_change_events_invite_created
	ON invite_change_events(invite_id, created_at, id)
`);

const inviteColumns = db
	.prepare(`PRAGMA table_info(invites)`)
	.all() as Array<{ name: string }>;

if (!inviteColumns.some((column) => column.name === 'dress_up_choices')) {
	db.exec(`ALTER TABLE invites ADD COLUMN dress_up_choices TEXT NOT NULL DEFAULT ''`);
}

if (!inviteColumns.some((column) => column.name === 'love_tap_count')) {
	db.exec(`ALTER TABLE invites ADD COLUMN love_tap_count INTEGER NOT NULL DEFAULT 0`);
}

if (!inviteColumns.some((column) => column.name === 'rules_accepted')) {
	db.exec(`ALTER TABLE invites ADD COLUMN rules_accepted INTEGER NOT NULL DEFAULT 0`);
}
