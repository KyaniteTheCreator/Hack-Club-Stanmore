import { describe, expect, it } from "vitest";
import { edgeFunctionErrorMessage } from "./edgeFunctionErrors";

describe("edgeFunctionErrorMessage", () => {
  it("explains how to resolve an unreachable function", async () => {
    await expect(
      edgeFunctionErrorMessage(
        new Error("Failed to send a request to the Edge Function"),
        "manage-users",
      ),
    ).resolves.toContain("Verify it is deployed");
  });

  it("uses the response error from a deployed function", async () => {
    const error = Object.assign(
      new Error("Edge Function returned a non-2xx status code"),
      {
        context: new Response(JSON.stringify({ error: "Staff access is required." }), {
          status: 403,
        }),
      },
    );
    await expect(
      edgeFunctionErrorMessage(error, "manage-users"),
    ).resolves.toBe("Staff access is required.");
  });
});
