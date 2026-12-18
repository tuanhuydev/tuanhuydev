import { requireUser } from "@server/utils/requireUser";
import { PropsWithChildren } from "react";

/** Keeps the dashboard shell from rendering for anyone who is not signed in. Pages check the session themselves. */
export default async function SignedIn({ children }: PropsWithChildren) {
  await requireUser();
  return children;
}
