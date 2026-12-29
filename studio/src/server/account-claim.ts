import "server-only";
import { clearAccountLoras } from "./account-loras";
import { getPrefs, removeChatKey } from "./chat/store";
import { forgetComputer } from "./computer/tasks";
import { revokeWorkersOf } from "./computer/workers";
import { forgetKeyNotes } from "./key-notes";
import { forgetLink } from "./remote-link";
import { clearRunOn } from "./run-on";

/**
 * Someone else than whoever signed up with an account is about to take it over (auth.ts claimUnconfirmedAccount, which
 * drops its GPU and provider keys). Everything else that sends its work or words to a machine or an account of that
 * person goes too: paired computers, the pick of where runs go, the chat key and the linked site.
 */
export function forgetConnections(accountId: string): void {
  const principal = `acct:${accountId}` as const;
  clearAccountLoras(accountId);
  forgetKeyNotes(accountId);
  forgetComputer(principal, "disconnected");
  revokeWorkersOf(principal);
  clearRunOn(accountId);
  if (getPrefs(accountId).key) removeChatKey(accountId);
  forgetLink(`account:${accountId}`);
}
