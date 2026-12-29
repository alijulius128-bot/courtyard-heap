import { useMemo } from "react";

import { collection } from "./db";
import { errorMessage } from "./format";
import { useRead } from "./hooks";
import { cleanName } from "./cleanName";

export interface BoardName {
  /** Lowercase wallet of the person who saved the card. */
  wallet: string;
  /** Their display name, already made safe to show. */
  name: string;
}

interface ProfileValue {
  displayName?: string;
}

/**
 * Display names from people's player cards, by lowercase wallet.
 *
 * A card is the saved record in the "profiles" collection. Its displayName is the one field anyone
 * may read (the bio stays private to its writer, see src/lib/dataRules.json), so a name can sit
 * next to the wallet that set it on a leaderboard.
 *
 * A wallet sets its own card key, so it is the wallet itself. Where the server names the writer the
 * record carries owner; where it hides it, the key still gives the wallet, so a name always lines
 * up with its row.
 */
export function useDisplayNames(options: { enabled?: boolean; limit?: number } = {}) {
  const enabled = options.enabled ?? true;
  const limit = Math.max(1, Math.min(options.limit ?? 100, 100));
  const read = useRead(
    () => collection<ProfileValue>("profiles").list({ where: [["displayName", "ne", ""]], limit }),
    [limit],
    enabled,
    { live: false },
  );

  const records = read.data?.records;
  const names = useMemo(() => {
    const found = new Map<string, string>();
    if (!enabled) return found;
    for (const r of records ?? []) {
      const wallet = (r.owner ?? r.key ?? "").toLowerCase();
      if (!wallet.startsWith("0x")) continue;
      const name = cleanName(String(r.value?.displayName ?? ""));
      if (name) found.set(wallet, name);
    }
    return found;
  }, [records, enabled]);

  return {
    names,
    /** The name saved on a wallet's player card, or "" when it has none. */
    nameOf: (wallet: string) => names.get(wallet.toLowerCase()) ?? "",
    loading: read.loading,
    error: read.error ? errorMessage(read.error) : null,
    refresh: read.refresh,
    updatedAt: read.updatedAt,
  };
}

export type DisplayNames = ReturnType<typeof useDisplayNames>;
