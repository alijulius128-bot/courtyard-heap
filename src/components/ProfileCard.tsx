import { useEffect, useState } from "react";
import { Loader2, Trash2, UserRound } from "lucide-react";

import { deleteMyData } from "../lib/db";
import { errorMessage } from "../lib/format";
import { useCollection, useDbSession } from "../lib/useDb";
import { Skeleton } from "./ui/skeleton";

/** What a player saves about themselves. Private: only the wallet that saved it reads it back. */
interface Profile {
  displayName: string;
  bio: string;
}

const NAME_KEY = "profile";
const NAME_MAX = 24;
const BIO_MAX = 160;

/** A quiet line of text in the game's own ink, for the title screen. */
function Line({ tone = "info", children }: { tone?: "info" | "success" | "danger"; children: React.ReactNode }) {
  const colour = tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-muted-foreground";
  return (
    <p role={tone === "danger" ? "alert" : undefined} className={"text-xs font-semibold " + colour}>
      {children}
    </p>
  );
}

/**
 * The player's own profile card: a display name and a short bio, saved in GoodBuild's app data under
 * this wallet alone. Signing in is one free signature, no fee and no transaction; playing never needs it.
 */
export function ProfileCard({ className = "" }: { className?: string }) {
  const session = useDbSession();
  const profiles = useCollection<Profile>("profiles", { enabled: session.signedIn, wallet: session.wallet });
  const record = profiles.records.find((r) => r.key === NAME_KEY);

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Fill the form from what was saved, but never overwrite what the player is typing.
  useEffect(() => {
    if (touched || !record) return;
    setDisplayName(String(record.value?.displayName ?? ""));
    setBio(String(record.value?.bio ?? ""));
  }, [record, touched]);

  if (session.loading) {
    return (
      <div className={"space-y-2 " + className} aria-busy>
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }

  if (!session.signedIn) {
    return (
      <div className={"space-y-2 rounded-xl bg-muted p-3 text-left " + className}>
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <UserRound className="size-4 text-muted-foreground" aria-hidden />
          Your player card
        </p>
        <p className="text-xs font-semibold text-muted-foreground">
          Sign in with your wallet to save a display name and a short bio. One free signature, no fee, and only you can read it.
          Playing never needs it.
        </p>
        <button
          type="button"
          className="w-full border-2 border-border font-extrabold"
          disabled={session.signingIn}
          onClick={() => void session.signIn()}
        >
          {session.signingIn ? "Waiting for your wallet…" : "Sign in with wallet"}
        </button>
        {session.error && <Line tone="danger">{session.error}</Line>}
      </div>
    );
  }

  const name = displayName.replace(/\s+/g, " ").trim();
  const trimmedBio = bio.trim();
  const nameError = name.length > NAME_MAX ? "Keep it to " + NAME_MAX + " characters or fewer." : "";
  const bioError = trimmedBio.length > BIO_MAX ? "Keep it to " + BIO_MAX + " characters or fewer." : "";
  const canSave = name.length > 0 && !nameError && !bioError && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setSaid(null);
    try {
      await profiles.put(NAME_KEY, { displayName: name, bio: trimmedBio });
      setTouched(false);
      setSaid({ tone: "success", text: "Card saved. Only your wallet can read it." });
    } catch (e) {
      setSaid({ tone: "danger", text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  async function forget() {
    setDeleting(true);
    setSaid(null);
    try {
      await deleteMyData();
      setDisplayName("");
      setBio("");
      setTouched(false);
      setSaid({ tone: "success", text: "Everything you saved is gone." });
    } catch (e) {
      setSaid({ tone: "danger", text: errorMessage(e) });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={"space-y-2 rounded-xl bg-muted p-3 text-left " + className}>
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <UserRound className="size-4 text-muted-foreground" aria-hidden />
        Your player card
      </p>

      {profiles.loading ? (
        <div className="space-y-2" aria-busy>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : profiles.error ? (
        <div className="space-y-1">
          <Line tone="danger">Your card didn't load. {errorMessage(profiles.error)}</Line>
          <button type="button" className="border-2 border-border text-xs font-extrabold" onClick={() => void profiles.refresh()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {!record && (
            <p className="text-xs font-semibold text-muted-foreground">
              No card yet. Add a display name and a short bio, then save.
            </p>
          )}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label htmlFor="profile-name" className="block text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
              Display name
            </label>
            <input
              id="profile-name"
              value={displayName}
              maxLength={120}
              autoComplete="nickname"
              placeholder="How you want to be called"
              onChange={(e) => {
                setTouched(true);
                setDisplayName(e.target.value);
              }}
              onBlur={() => setTouched(true)}
              className="w-full rounded-xl border-2 border-border bg-card px-3 text-foreground placeholder:text-muted-foreground"
            />
            {nameError && <Line tone="danger">{nameError}</Line>}

            <label htmlFor="profile-bio" className="block text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
              Short bio
            </label>
            <textarea
              id="profile-bio"
              value={bio}
              rows={2}
              maxLength={400}
              placeholder="A line or two about you, optional"
              onChange={(e) => {
                setTouched(true);
                setBio(e.target.value);
              }}
              onBlur={() => setTouched(true)}
              className="w-full resize-none rounded-xl border-2 border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            {bioError && <Line tone="danger">{bioError}</Line>}

            <button
              type="submit"
              disabled={!canSave}
              className="w-full border-0 bg-primary font-extrabold text-primary-foreground disabled:opacity-50"
            >
              {saving ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Saving…
                </span>
              ) : (
                "Save card"
              )}
            </button>
          </form>

          {record && (
            <div className="rounded-xl bg-card p-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">Saved</p>
              <p className="text-base font-extrabold">{String(record.value?.displayName ?? "")}</p>
              {record.value?.bio ? (
                <p className="text-sm font-semibold text-foreground">{String(record.value.bio)}</p>
              ) : (
                <p className="text-sm font-semibold text-muted-foreground">No bio yet.</p>
              )}
            </div>
          )}
        </>
      )}

      {said && <Line tone={said.tone}>{said.text}</Line>}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          className="border-2 border-border text-xs font-extrabold text-muted-foreground"
          disabled={session.signingIn}
          onClick={() => void session.signOut()}
        >
          Sign out
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1 border-2 border-border text-xs font-extrabold text-danger"
          disabled={deleting}
          onClick={() => void forget()}
        >
          {deleting ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Trash2 className="size-3" aria-hidden />}
          {deleting ? "Deleting…" : "Delete my data"}
        </button>
      </div>
      {session.isPreview && (
        <Line>
          Preview: your card stays in this browser and sign-in needs no signature. Publish to store it for real.
        </Line>
      )}
    </div>
  );
}
