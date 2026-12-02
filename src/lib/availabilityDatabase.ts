import { DatabaseSync } from "node:sqlite";

export interface AvailabilityEntry {
  discordId: string;
  date: string;
  startTime: string;
  endTime: string;
  utcOffsetHours: number;
}

export interface StoredAvailability {
  availability_date: string;
  start_time: string | null;
  end_time: string | null;
  utc_offset_hours: number | null;
  availability_time: string | null;
  timezone: string | null;
}

export function openAvailabilityDatabase(
  path = process.env.AVAILABILITY_DB_PATH ?? "availability.sqlite",
): DatabaseSync {
  const database = new DatabaseSync(path);
  try {
    initializeAvailabilityDatabase(database);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

export function initializeAvailabilityDatabase(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_timezones (
      discord_id TEXT PRIMARY KEY,
      timezone TEXT NOT NULL,
      utc_offset_hours INTEGER
    );
    CREATE TABLE IF NOT EXISTS availability (
      id INTEGER PRIMARY KEY,
      discord_id TEXT NOT NULL,
      availability_date TEXT NOT NULL,
      availability_time TEXT,
      timezone TEXT,
      start_time TEXT,
      end_time TEXT,
      utc_offset_hours INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  addColumnIfMissing(database, "user_timezones", "utc_offset_hours", "INTEGER");
  addColumnIfMissing(database, "availability", "start_time", "TEXT");
  addColumnIfMissing(database, "availability", "end_time", "TEXT");
  addColumnIfMissing(database, "availability", "utc_offset_hours", "INTEGER");
}

export function getUtcOffset(database: DatabaseSync, discordId: string): number | undefined {
  const row = database
    .prepare("SELECT utc_offset_hours FROM user_timezones WHERE discord_id = ?")
    .get(discordId) as { utc_offset_hours: number | null } | undefined;
  return row?.utc_offset_hours ?? undefined;
}

export function saveUtcOffset(database: DatabaseSync, discordId: string, offset: number): void {
  const timezone = `UTC${offset >= 0 ? "+" : ""}${offset}`;
  database
    .prepare(`
      INSERT INTO user_timezones (discord_id, timezone, utc_offset_hours)
      VALUES (?, ?, ?)
      ON CONFLICT(discord_id) DO UPDATE SET
        timezone = excluded.timezone,
        utc_offset_hours = excluded.utc_offset_hours
    `)
    .run(discordId, timezone, offset);
}

export function saveAvailability(database: DatabaseSync, entry: AvailabilityEntry): void {
  const timezone = `UTC${entry.utcOffsetHours >= 0 ? "+" : ""}${entry.utcOffsetHours}`;
  database
    .prepare(`
      INSERT INTO availability (
        discord_id, availability_date, availability_time, timezone,
        start_time, end_time, utc_offset_hours
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      entry.discordId,
      entry.date,
      entry.startTime,
      timezone,
      entry.startTime,
      entry.endTime,
      entry.utcOffsetHours,
    );
}

export function getAvailabilityForDate(
    database: DatabaseSync,
    discordId: string,
    date: string,
): StoredAvailability[] {
    const rows = database
      .prepare(`
        SELECT availability_date, start_time, end_time, utc_offset_hours, availability_time, timezone
        FROM availability
        WHERE discord_id = ? AND availability_date = ?
        ORDER BY COALESCE(start_time, availability_time), id
      `)
      .all(discordId, date);
    return mapAvailabilityRows(rows);
}

export function getAvailabilityForDateRange(
    database: DatabaseSync,
    discordId: string,
    startDate: string,
    endDate: string,
): StoredAvailability[] {
    const rows = database
      .prepare(`
        SELECT availability_date, start_time, end_time, utc_offset_hours, availability_time, timezone
        FROM availability
        WHERE discord_id = ? AND availability_date >= ? AND availability_date <= ?
        ORDER BY availability_date, COALESCE(start_time, availability_time), id
      `)
      .all(discordId, startDate, endDate);
    return mapAvailabilityRows(rows);
}

function mapAvailabilityRows(rows: Record<string, string | number | bigint | Uint8Array | null>[]): StoredAvailability[] {
    return rows.map((row) => ({
      availability_date: typeof row.availability_date === "string" ? row.availability_date : "",
      start_time: typeof row.start_time === "string" ? row.start_time : null,
      end_time: typeof row.end_time === "string" ? row.end_time : null,
      utc_offset_hours: typeof row.utc_offset_hours === "number" ? row.utc_offset_hours : null,
      availability_time: typeof row.availability_time === "string" ? row.availability_time : null,
      timezone: typeof row.timezone === "string" ? row.timezone : null,
    }));
}

export function closeAvailabilityDatabase(database: DatabaseSync): void {
  database.close();
}

function addColumnIfMissing(
  database: DatabaseSync,
  table: string,
  column: string,
  definition: string,
): void {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((existing) => existing.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
