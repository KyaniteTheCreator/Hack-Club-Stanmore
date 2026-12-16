import { describe, expect, it } from "vitest";
import { hasRequiredText, isValidEmail } from "./validation";

describe("public form validation", () => {
  it("accepts conventional email addresses", () => {
    expect(isValidEmail("member@example.com")).toBe(true);
  });

  it("rejects malformed email addresses", () => {
    expect(isValidEmail("member@")).toBe(false);
  });

  it("rejects blank required text", () => {
    expect(hasRequiredText("   ")).toBe(false);
    expect(hasRequiredText(null)).toBe(false);
  });

  it("accepts meaningful required text", () => {
    expect(hasRequiredText("I want to build accessible websites")).toBe(true);
  });
});
