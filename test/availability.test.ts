import { describe, expect, it } from "vitest";
import {
  closeAvailabilityDatabase,
  getAvailabilityForDate,
  getAvailabilityForDateRange,
  getUtcOffset,
  initializeAvailabilityDatabase,
  openAvailabilityDatabase,
  saveAvailability,
  saveUtcOffset,
} from "../src/lib/availabilityDatabase.js";
import {
  getDatesUntilDecember13,
  getUpcomingDates,
  normalizeTime,
  parseUtcOffset,
} from "../src/lib/timezone.js";
import { DatabaseSync } from "node:sqlite";

describe("availability helpers", () => {
  it("accepts whole-hour UTC offsets in range", () => {
    expect(parseUtcOffset("UTC+3")).toBe(3);
    expect(parseUtcOffset("UTC-12")).toBe(-12);
    expect(parseUtcOffset("UTC+14")).toBe(14);
    expect(parseUtcOffset("UTC+5:30")).toBeUndefined();
    expect(parseUtcOffset("UTC+15")).toBeUndefined();
  });

  it("normalizes valid 24-hour times", () => {
    expect(normalizeTime("7:00")).toBe("07:00");
    expect(normalizeTime("19:00")).toBe("19:00");
    expect(normalizeTime("24:00")).toBeUndefined();
    expect(normalizeTime("12:60")).toBeUndefined();
  });

  it("creates 25 dates starting with the date at the saved UTC offset", () => {
    const dates = getUpcomingDates(-8, new Date("2026-01-01T01:00:00Z"));

    expect(dates).toHaveLength(25);
    expect(dates[0].value).toBe("2025-12-31");
    expect(dates[24].value).toBe("2026-01-24");
  });

  it("lists dates through December 13 and stops after the cutoff", () => {
    const dates = getDatesUntilDecember13(0, new Date("2026-12-02T12:00:00Z"));
    expect(dates).toHaveLength(12);
    expect(dates[0].value).toBe("2026-12-02");
    expect(dates[11].value).toBe("2026-12-13");
    expect(getDatesUntilDecember13(0, new Date("2026-12-14T12:00:00Z"))).toHaveLength(0);
    expect(getDatesUntilDecember13(0, new Date("2026-01-01T12:00:00Z"))).toHaveLength(347);
  });

  it("stores the Discord ID, date, time range, and UTC offset", () => {
    const database = openAvailabilityDatabase(":memory:");
    try {
      saveUtcOffset(database, "discord-user-123", -5);
      saveAvailability(database, {
        discordId: "discord-user-123",
        date: "2026-06-15",
        startTime: "07:00",
        endTime: "19:00",
        utcOffsetHours: -5,
      });

      expect(getUtcOffset(database, "discord-user-123")).toBe(-5);
      expect(getAvailabilityForDate(database, "discord-user-123", "2026-06-15")).toHaveLength(1);
      expect(getAvailabilityForDate(database, "another-user", "2026-06-15")).toHaveLength(0);
      expect(getAvailabilityForDate(database, "discord-user-123", "2026-06-16")).toHaveLength(0);
      expect(
        getAvailabilityForDateRange(database, "discord-user-123", "2026-06-01", "2026-06-30"),
      ).toHaveLength(1);
      expect(
        getAvailabilityForDateRange(database, "discord-user-123", "2026-06-16", "2026-06-30"),
      ).toHaveLength(0);
      expect(
        database
          .prepare("SELECT discord_id, availability_date, start_time, end_time, timezone, utc_offset_hours FROM availability")
          .get(),
      ).toEqual({
        discord_id: "discord-user-123",
        availability_date: "2026-06-15",
        start_time: "07:00",
        end_time: "19:00",
        timezone: "UTC-5",
        utc_offset_hours: -5,
      });
    } finally {
      closeAvailabilityDatabase(database);
    }
  });

  it("adds range columns to an existing availability database without dropping old fields", () => {
    const database = new DatabaseSync(":memory:");
    try {
      database.exec(`
        CREATE TABLE user_timezones (discord_id TEXT PRIMARY KEY, timezone TEXT NOT NULL);
        CREATE TABLE availability (
          id INTEGER PRIMARY KEY,
          discord_id TEXT NOT NULL,
          availability_date TEXT NOT NULL,
          availability_time TEXT NOT NULL,
          timezone TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      initializeAvailabilityDatabase(database);

      const columns = database.prepare("PRAGMA table_info(availability)").all() as { name: string }[];
      expect(columns.map(({ name }) => name)).toContain("start_time");
      expect(columns.map(({ name }) => name)).toContain("end_time");
      expect(columns.map(({ name }) => name)).toContain("utc_offset_hours");
    } finally {
      closeAvailabilityDatabase(database);
    }
  });
});
