import { Hourglass } from "lucide-react";
import { EmptyBlock } from "../components/States.tsx";
import { t } from "../i18n.ts";

/** Parts of the sidebar that belong to later tasks (assistant, connections, agents, notices). */
export function ComingSoonView({ title }: { title: string }) {
  return (
    <div>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{title}</h1>
      <EmptyBlock title={t("soon.title")} body={t("soon.body")} action={<Hourglass className="size-5 text-muted-foreground" />} />
    </div>
  );
}
