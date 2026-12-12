/**
 * The confirmation card for a workflow proposal (T24b). The assistant can only *propose*; nothing
 * in a flow that creates or moves data runs until the person presses this "Ejecutar" button.
 */

import { useState } from "react";
import { Input } from "@orbit/ui";
import { t } from "../i18n.ts";
import { removeWorkflowOffer, useWorkflowOffers, type WorkflowOffer } from "./pending.ts";

function OfferCard({ offer }: { offer: WorkflowOffer }) {
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...offer.values }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function execute() {
    setBusy(true);
    setError("");
    try {
      await offer.onExecute(values);
      removeWorkflowOffer(offer.id);
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("workflows.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="pointer-events-auto w-full rounded-card border border-border bg-surface-2 p-3 text-foreground"
      aria-label={`Flujo propuesto: ${offer.name}`}
      data-testid="workflow-offer"
    >
      <p className="text-[13px] font-medium leading-snug">{offer.name}</p>
      <ol className="mt-1 space-y-0.5 text-xs text-muted-foreground">
        {offer.steps.map((step, index) => (
          <li key={`${step}-${index}`}>
            {index + 1}. {step}
          </li>
        ))}
      </ol>
      {offer.variables.length > 0 ? (
        <div className="mt-2 grid gap-1.5">
          <p className="label-mono">{t("workflows.variables")}</p>
          {offer.variables.map((name) => (
            <Input
              key={name}
              value={values[name] ?? ""}
              placeholder={`{{${name}}}`}
              aria-label={name}
              onChange={(event) => setValues((previous) => ({ ...previous, [name]: event.target.value }))}
            />
          ))}
        </div>
      ) : null}
      {error ? (
        <p className="mt-2 text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center rounded-control bg-brand px-3 text-xs font-medium text-brand-foreground relief transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void execute()}
          disabled={busy}
          data-testid="workflow-execute"
        >
          {t("workflows.run")}
        </button>
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center rounded-control border border-border bg-surface px-3 text-xs relief transition-colors hover:bg-muted"
          onClick={() => removeWorkflowOffer(offer.id)}
          disabled={busy}
        >
          {t("workflows.cancel")}
        </button>
      </div>
    </section>
  );
}

/** Workflow approvals awaiting an explicit click. */
export function WorkflowOffers() {
  const offers = useWorkflowOffers();
  if (offers.length === 0) return null;
  return (
    <div
      className="flex flex-col gap-2"
      data-testid="workflow-offers"
    >
      {offers.map((offer) => (
        <OfferCard key={offer.id} offer={offer} />
      ))}
    </div>
  );
}
