import { Button, Input, Select } from "@orbit/ui";
import type { DeadlineResult } from "@orbit/shared";
import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { maxTitleLength, message, type TodayItem } from "./actions.ts";
import { calendar } from "./calendar.ts";
import { dayLabel, parseDate, today } from "./dates.ts";
import { connectPanel, type DeskaSdk } from "./deska.ts";
import "./styles.css";

const deska = (window as Window & { deska?: DeskaSdk }).deska;
const updates = new EventTarget();
const refresh = () => updates.dispatchEvent(new Event("today"));
const panel = deska && connectPanel(deska, calendar.compute, refresh);

const fullDate = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

function DeadlineCalculator() {
  const [start, setStart] = useState(today);
  const [ruleId, setRuleId] = useState(calendar.terms[0]?.id ?? "");
  const [result, setResult] = useState<DeadlineResult>();
  const [error, setError] = useState("");

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setResult(calendar.compute({ start_date: start, rule_id: ruleId }));
      setError("");
    } catch (error) {
      setResult(undefined);
      setError(message(error));
    }
  }

  function resetResult() {
    setResult(undefined);
    setError("");
  }

  return (
    <section className="pane" aria-labelledby="deadline-heading">
      <header className="pane-heading">
        <h2 id="deadline-heading">Vencimientos</h2>
        <p>Calendario judicial colombiano</p>
      </header>
      <form className="deadline-form" onSubmit={calculate}>
        <label htmlFor="deadline-rule">Término</label>
        <Select id="deadline-rule" value={ruleId} required onChange={(event) => {
          setRuleId(event.target.value);
          resetResult();
        }}>
          {calendar.terms.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <label htmlFor="deadline-start">Fecha de inicio</label>
        <Input id="deadline-start" type="date" required value={start} onChange={(event) => {
          setStart(event.target.value);
          resetResult();
        }} />
        <Button className="calculate" type="submit">Calcular vencimiento</Button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <div aria-live="polite">
        {result && (
          <div className="deadline-result">
            <span className="result-label">Vence el</span>
            <time className="due-date" dateTime={result.due_date}>{dayLabel(result.due_date)}</time>
            <p>{result.explanation_es}</p>
            {result.excluded_days.length > 0 && (
              <details>
                <summary>Días excluidos ({result.excluded_days.length})</summary>
                <ul>{result.excluded_days.map(({ date, label }) => (
                  <li key={date}><time dateTime={date}>{dayLabel(date)}</time>{label}</li>
                ))}</ul>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface TodayProps {
  actions?: NonNullable<typeof panel>["actions"];
  unavailable?: string;
}

function TodayList({ actions, unavailable = "Abre el panel en Deska para guardar pendientes." }: TodayProps) {
  const [day, setDay] = useState(today);
  const [items, setItems] = useState<TodayItem[]>();
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [readError, setReadError] = useState("");
  const [writeError, setWriteError] = useState("");

  useEffect(() => {
    if (!actions) return;
    let active = true;
    let request = 0;
    let displayedDay = today();
    const update = () => {
      const current = ++request;
      void actions.listToday().then(({ date, items }) => {
        if (active && current === request) {
          displayedDay = date;
          setDay(date);
          setItems(items);
          setReadError("");
        }
      }).catch(() => {
        if (active && current === request) setReadError("No se pudo abrir la lista de hoy.");
      });
    };
    updates.addEventListener("today", update);
    update();
    const clock = window.setInterval(() => {
      if (today() !== displayedDay) update();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(clock);
      updates.removeEventListener("today", update);
    };
  }, [actions]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!actions || saving) return;
    setSaving(true);
    setWriteError("");
    try {
      await actions.addItem({ title });
      setTitle("");
      refresh();
    } catch (error) {
      setWriteError(message(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="pane" aria-labelledby="today-heading">
      <header className="pane-heading">
        <h2 id="today-heading">Hoy</h2>
        <time dateTime={day}>{fullDate.format(parseDate(day))}</time>
      </header>
      <form className="today-form" onSubmit={(event) => void add(event)}>
        <label htmlFor="item-title">Nuevo pendiente</label>
        <div className="today-fields">
          <Input id="item-title" placeholder="Ej. Revisar un auto" maxLength={maxTitleLength} required
            value={title} disabled={!actions || saving} onChange={(event) => setTitle(event.target.value)} />
          <Button type="submit" variant="outline" disabled={!actions || saving || !title.trim()}>
            {saving ? "Guardando…" : "Agregar"}
          </Button>
        </div>
      </form>
      {writeError && <p className="error" role="alert">{writeError}</p>}
      <div className="today-content" aria-live="polite">
        {!actions ? <p>{unavailable}</p>
          : readError ? <p className="error">{readError}</p>
          : !items ? <p>Cargando pendientes…</p>
          : items.length === 0 ? <p>No hay pendientes para hoy.</p>
          : <ul className="today-items">{items.map(({ id, title }) => <li key={id}>{title}</li>)}</ul>}
      </div>
    </section>
  );
}

function App({ actions, unavailable }: TodayProps) {
  return (
    <main className="panel">
      <header className="panel-heading"><span className="orbit-mark" aria-hidden="true" /><h1>Orbit Lite</h1></header>
      <div className="workspace"><DeadlineCalculator /><TodayList actions={actions} unavailable={unavailable} /></div>
    </main>
  );
}

function applyTheme({ mode }: { mode: "light" | "dark" }) {
  document.documentElement.classList.toggle("dark", mode === "dark");
}

function render(props: TodayProps = {}) {
  createRoot(document.getElementById("root")!).render(<App {...props} />);
}

if (panel && deska) {
  deska.on("theme", applyTheme);
  void panel.ready.then(({ place, theme }) => {
    if (place !== "connector") {
      applyTheme(theme);
      render({ actions: panel.actions });
    }
  }, () => render({ unavailable: "Deska no pudo iniciar el almacenamiento. Vuelve a abrir el panel para guardar pendientes." }));
} else {
  render();
}
