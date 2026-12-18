import { authService } from "@server/services/AuthService";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

/**
 * Sends anyone who is not signed in to the sign-in page. Call it first in every dashboard page and in
 * dashboard-only data helpers: a layout cannot do this job, because Next renders a page at the same time
 * as its layout, so the page's data would already be on its way. The session is verified with the auth
 * server, and the result is shared within one request.
 */
export const requireUser = cache(async () => {
  // Per request, never while prerendering: the session cannot be known at build time.
  await connection();
  const user = await authService.getCurrentUserProfile();
  if (!user) redirect("/auth/sign-in");
  return user;
});
