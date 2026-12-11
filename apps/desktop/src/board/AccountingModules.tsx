import { useState } from "react";
import { Badge, Button, Select } from "@orbit/ui";
import { EmptyBlock } from "../components/States.tsx";
import { useOrbit } from "../data/OrbitProvider.tsx";
import { clientObligations, dianCalendar, dianDueDate, dianTag } from "../lib/dian.ts";
import { dueLabel } from "../lib/dates.ts";
import { toneForDays } from "../lib/trade-modules.ts";
import { TradeItemLink } from "./TradeModules.tsx";

const CLIENT_SPACE = "space:clientes-contables";
const OBLIGATION_SPACE = "space:obligaciones";

export function DianCalendarModule() {
  const { items, projects, today, createItem } = useOrbit();
  const clients = projects.filter((project) => project.space_id === CLIENT_SPACE);
  const [clientId, setClientId] = useState("");
  const [taxId, setTaxId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [digit, setDigit] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const tax = dianCalendar.obligations.find(({ id }) => id === taxId);
  const date = dianDueDate(taxId, dianCalendar.year, periodId, digit);
  const rows = clientObligations(clients, items, today);
  const duplicate = rows.find(({ project }) => project.id === clientId)?.obligations.some(({ id, period }) => id === taxId && period === periodId);

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Calendario {dianCalendar.year}. Consultado el {dianCalendar.reviewed_on}. Validación profesional pendiente. Verifica con DIAN el régimen, las excepciones y los cambios de fecha. <a href={dianCalendar.source} target="_blank" rel="noreferrer" className="underline">Fuente DIAN</a>.</p>
      {today > "2027-01-31" ? <p className="text-sm text-warn">Tabla histórica. Falta un calendario actualizado.</p> : null}
      {!clients.length ? <EmptyBlock title="Sin clientes registrados" body="Agrega clientes en Clientes para organizar sus obligaciones." /> : <>
        <form className="flex flex-wrap items-end gap-2" onSubmit={async (event) => {
          event.preventDefault();
          if (!date || !tax || !clients.some(({ id }) => id === clientId) || duplicate || status === "saving") return;
          setStatus("saving");
          try {
            await createItem({
              kind: "task", title: `${tax.name} ${periodId}/${dianCalendar.year}`, status: "todo",
              description: `Calendario DIAN ${dianCalendar.year}, consultado ${dianCalendar.reviewed_on}. Validación profesional pendiente. ${dianCalendar.source}`,
              space_id: OBLIGATION_SPACE, project_id: clientId, due_date: date,
              tags: [dianTag(taxId, dianCalendar.year, periodId, digit)], source: "manual",
              assignee: null, starts_at: null, ends_at: null, calculation_id: null,
              estimated_minutes: null, priority: "medium", depends_on: [], recurrence: null,
            });
            setStatus("saved");
          } catch {
            setStatus("error");
          }
        }}>
          <label className="flex flex-col gap-1 text-xs">Cliente
            <Select value={clientId} onChange={(event) => { setClientId(event.target.value); setStatus("idle"); }} disabled={status === "saving"}>
              <option value="">Elegir cliente</option>
              {clients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs">Obligación
            <Select value={taxId} onChange={(event) => { setTaxId(event.target.value); setPeriodId(""); setStatus("idle"); }} disabled={status === "saving"}>
              <option value="">Elegir obligación</option>
              {dianCalendar.obligations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs">Período (meses)
            <Select value={periodId} onChange={(event) => { setPeriodId(event.target.value); setStatus("idle"); }} disabled={!tax || status === "saving"}>
              <option value="">Elegir período</option>
              {tax?.periods.map(({ id }) => <option key={id} value={id}>{id}</option>)}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs">Último dígito del NIT (sin DV)
            <Select value={digit} onChange={(event) => { setDigit(event.target.value); setStatus("idle"); }} disabled={status === "saving"}>
              <option value="">Elegir dígito</option>
              {[..."0123456789"].map((value) => <option key={value}>{value}</option>)}
            </Select>
          </label>
          <Button type="submit" size="sm" variant="accent" disabled={!date || !clientId || duplicate || status === "saving"}>Registrar obligación</Button>
        </form>
        <p className="text-sm" aria-live="polite">
          {status === "saved" ? "Obligación registrada."
            : duplicate ? "Ya hay un registro para este cliente, obligación y período."
            : status === "error" ? "No se pudo guardar. Intenta de nuevo."
            : date ? `Fecha DIAN: ${date}` : "Elige obligación, período y último dígito para consultar el vencimiento."}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr>
              <th scope="col" className="p-2">Cliente</th>
              {dianCalendar.obligations.map(({ id, name }) => <th scope="col" key={id} className="p-2">{name}</th>)}
            </tr></thead>
            <tbody>{rows.map(({ project, obligations }) => <tr key={project.id} className="border-t border-border align-top">
              <th scope="row" className="p-2 font-medium">{project.name}</th>
              {dianCalendar.obligations.map(({ id }) => {
                const records = obligations.filter((record) => record.id === id);
                return <td key={id} className="p-2">
                  {records.length ? records.map(({ item, date, period, digit }) => (
                    <div key={item.id} className="py-1">
                      <TradeItemLink item={item}><span>{period} · {date}</span></TradeItemLink>
                      <p className="px-2 text-xs text-muted-foreground">NIT termina en {digit} · {item.status === "done" ? "Cumplida" : dueLabel(date, today)}</p>
                      {item.due_date && item.due_date !== date ? <p className="px-2 text-xs text-warn">El pendiente tiene otra fecha guardada.</p> : null}
                    </div>
                  )) : <span className="text-xs text-muted-foreground">Sin registro</span>}
                </td>;
              })}
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    </div>
  );
}

export function ClientStatusModule() {
  const { items, projects, today } = useOrbit();
  const rows = clientObligations(projects.filter((project) => project.space_id === CLIENT_SPACE), items, today);
  if (!rows.length) return <EmptyBlock title="Sin clientes registrados" body="Registra clientes y sus obligaciones DIAN para ver el próximo vencimiento." />;
  return (
    <ul>
      {rows.map(({ project, firstOpen, days, obligations }) => (
        <li key={project.id} className="border-b border-border py-2">
          <p className="text-sm font-medium">{project.name}</p>
          {firstOpen && days !== null ? <div className="flex flex-wrap items-center gap-x-2">
            <TradeItemLink item={firstOpen.item} />
            <Badge variant={toneForDays(days)}>{dueLabel(firstOpen.date, today)}</Badge>
          </div> : <p className="text-xs text-muted-foreground">{obligations.length ? "Registros al día" : "Sin obligaciones registradas"}</p>}
        </li>
      ))}
    </ul>
  );
}
