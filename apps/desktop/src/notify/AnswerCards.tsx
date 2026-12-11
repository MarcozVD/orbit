import { useState } from "react";
import { ApiError, createClient } from "../api/client.ts";
import { resolveApiConfig } from "../api/config.ts";
import { t } from "../i18n.ts";
import { removePendingNotice, usePendingNotices, type PendingNotice } from "./pending.ts";
import { cardMessage } from "./quiet.ts";

type Answer = "yes" | "no" | "other";

interface Suggestion {
  id: string;
  start: string;
  end: string;
}

const time = (value: string): string => value.slice(11, 16);
const day = (value: string): string => value.slice(0, 10);

function suggestionsFrom(response: { suggested_blocks?: unknown[] }): Suggestion[] {
  const blocks = Array.isArray(response.suggested_blocks) ? response.suggested_blocks : [];
  return blocks
    .filter((block): block is Suggestion => {
      const value = block as Partial<Suggestion> | null;
      return Boolean(value && typeof value.id === "string" && typeof value.start === "string");
    })
    .map((block) => ({ id: block.id, start: block.start, end: block.end ?? block.start }));
}

/** One notice with its three answers. Responding is the only thing that touches the API here. */
function AnswerCard({ notice }: { notice: PendingNotice }) {
  const [busy, setBusy] = useState<Answer | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState("");

  const respond = async (value: Answer) => {
    if (busy) return;
    setBusy(value);
    setError("");
    try {
      const api = createClient(await resolveApiConfig());
      const response = await api.respondNotice(notice.id, { answer: value, block_id: notice.blockId });
      window.dispatchEvent(new Event("orbit:refresh"));
      if (value === "other") {
        const alternatives = suggestionsFrom(response);
        setAnswer("other");
        setSuggestions(alternatives);
        if (alternatives.length === 0) removePendingNotice(notice.id);
      } else {
        removePendingNotice(notice.id);
      }
    } catch (caught) {
      // 409 means it was answered elsewhere (phone, another window): drop the card, not an error.
      if (caught instanceof ApiError && caught.status === 409) removePendingNotice(notice.id);
      else setError(t("notice.answerError"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      className="pointer-events-auto w-full rounded-control border border-border bg-surface-2 p-3 text-foreground"
      aria-label={t("notice.answerTitle")}
      data-testid="notice-answer-card"
    >
      <p className="text-sm leading-snug">{cardMessage(notice.message)}</p>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      {answer === "other" && suggestions.length > 0 ? (
        <div className="mt-2 text-xs">
          <p className="font-medium">{t("notice.answerOtherTitle")}</p>
          <ul className="mt-1 space-y-0.5">
            {suggestions.map((block) => (
              <li key={block.id}>
                {day(block.start)} · {time(block.start)}–{time(block.end)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center rounded-control bg-brand px-3 text-xs font-medium text-brand-foreground relief transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void respond("yes")}
          disabled={busy !== null || answer === "other"}
          data-testid="notice-answer-yes"
        >
          {t("notice.answerYes")}
        </button>
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center rounded-control border border-border bg-surface px-3 text-xs relief transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void respond("no")}
          disabled={busy !== null || answer === "other"}
          data-testid="notice-answer-no"
        >
          {t("notice.answerNo")}
        </button>
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center rounded-control border border-border bg-surface px-3 text-xs relief transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void respond("other")}
          disabled={busy !== null || answer === "other"}
          data-testid="notice-answer-other"
        >
          {t("notice.answerOther")}
        </button>
        {answer === "other" ? (
          <button
            type="button"
            className="inline-flex h-7 cursor-pointer items-center rounded-control px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => removePendingNotice(notice.id)}
          >
            {t("notice.answerClose")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Answerable scheduling notices, oldest first. */
export function AnswerCards() {
  const pending = usePendingNotices();
  if (pending.length === 0) return null;
  return (
    <div
      className="flex flex-col gap-2"
      data-testid="notice-answer-cards"
    >
      {pending.map((notice) => (
        <AnswerCard key={notice.id} notice={notice} />
      ))}
    </div>
  );
}
