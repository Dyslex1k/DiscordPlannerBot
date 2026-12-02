import { describe, expect, it } from "vitest";
import { getAvailability } from "../../src/commands/getAvailability.js";

describe("get-availability command", () => {
  it("makes the date choice optional", () => {
    const options = getAvailability.data.toJSON().options;
    const dateOption = options.find((option) => option.name === "date");

    expect(dateOption?.required).toBe(false);
  });
});
