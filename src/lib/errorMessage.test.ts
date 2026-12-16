import { describe, expect, it } from "vitest";
import { errorMessage } from "./errorMessage";

describe("errorMessage", () => {
  it("preserves messages from Supabase error objects", () => {
    expect(
      errorMessage(
        { message: "relation joining_applications does not exist", code: "42P01" },
        "Unable to load applications.",
      ),
    ).toBe("relation joining_applications does not exist");
  });

  it("uses a fallback when an error has no readable message", () => {
    expect(errorMessage(null, "Unable to load applications.")).toBe(
      "Unable to load applications.",
    );
  });
});
