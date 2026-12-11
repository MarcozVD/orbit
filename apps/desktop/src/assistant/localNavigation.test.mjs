/**
 * "Enséñame X" must not depend on the model (T41). These tests pin the deterministic rule and
 * the difference between a request that is only navigation and one that also asks something else.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveLocalNavigation } from "./localNavigation.ts";

const SPACES = [
  { id: "procesos", name: "Procesos" },
  { id: "clientes", name: "Poderdantes" },
];
const PROJECTS = [{ id: "perez", name: "Proceso Pérez Demo" }];

test("the usual ways of asking for the calendar resolve locally", () => {
  for (const prompt of [
    "enséñame mi calendario",
    "muéstrame la agenda",
    "abre mi semana",
    "quiero ver el horario",
  ]) {
    const target = resolveLocalNavigation(prompt);
    assert.equal(target?.section, "calendar", prompt);
  }
});

test("agents, inbox, settings, today, home and account resolve to their sections", () => {
  assert.equal(resolveLocalNavigation("muéstrame mis agentes")?.section, "agents");
  assert.equal(resolveLocalNavigation("abre la bandeja")?.section, "inbox");
  assert.equal(resolveLocalNavigation("enséñame los ajustes")?.section, "settings");
  assert.equal(resolveLocalNavigation("qué tengo hoy, enséñame")?.section, undefined);
  assert.equal(resolveLocalNavigation("enséñame lo de hoy")?.section, "today");
  assert.equal(resolveLocalNavigation("llévame al inicio")?.section, "home");
  assert.equal(resolveLocalNavigation("abre mi cuenta")?.section, "account");
});

test("a named project or space opens exactly that one", () => {
  const project = resolveLocalNavigation("enséñame el proceso Pérez", { projects: PROJECTS, spaces: SPACES });
  assert.equal(project?.section, "project:perez");
  assert.equal(project?.spoken, "Abrí «Proceso Pérez Demo»");
  const space = resolveLocalNavigation("muéstrame Poderdantes", { spaces: SPACES });
  assert.equal(space?.section, "space:clientes");
});

test("'proyectos' or 'tablero' opens the board where projects live", () => {
  const board = resolveLocalNavigation("enséñame mis proyectos", { spaces: SPACES });
  assert.equal(board?.section, "space:clientes", "the first space by name");
  assert.equal(resolveLocalNavigation("enséñame mis proyectos"), null, "without spaces there is no board to open");
});

test("a mixed request navigates but leaves the explanation to the model", () => {
  const target = resolveLocalNavigation("enséñame mi calendario y qué tengo esta semana");
  assert.equal(target?.section, "calendar");
  assert.equal(target?.onlyNavigation, false);

  const pure = resolveLocalNavigation("enséñame mi calendario");
  assert.equal(pure?.onlyNavigation, true);
});

test("commands that are not 'show me' never resolve locally", () => {
  for (const prompt of ["crea una tarea para el viernes", "calcula el vencimiento", "hola", "borra el calendario"]) {
    assert.equal(resolveLocalNavigation(prompt), null, prompt);
  }
});
