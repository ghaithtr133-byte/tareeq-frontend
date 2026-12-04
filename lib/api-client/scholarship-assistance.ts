import { browserApiClient } from "@/lib/api-client/client";
import { ApiError } from "@/lib/api-client/error";
import type { ScholarshipAssistancePayload } from "@/lib/scholarship-assistance";

/** Existing public application contract. A 201 confirms storage, not email delivery. */
export async function submitScholarshipAssistance(payload: ScholarshipAssistancePayload, demo: boolean) {
  if (demo) {
    // Demonstrate pending/success without sending or retaining personal information.
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    return;
  }
  const response = await browserApiClient.post("/applications", payload, {
    // Public student submissions are explicitly non-credentialed in the deployed contract.
    withCredentials: false,
    timeout: 15_000,
  });
  if (response.status !== 201 || response.data?.success !== true || typeof response.data?.data?.message !== "string" || !response.data.data.message.trim()) {
    throw new ApiError(response.status, "Application storage was not confirmed.");
  }
}
