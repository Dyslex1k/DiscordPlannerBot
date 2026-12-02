import { describe, expect, it } from "vitest";
import { setAvailability } from "../../src/commands/setAvailability.js";

describe("set-availability command", () => {
  it("requires a UTC offset", () => {
    const options = setAvailability.data.toJSON().options;
    const utcOffsetOption = options.find((option) => option.name === "utc-offset");

    expect(utcOffsetOption?.required).toBe(true);
  });
});
