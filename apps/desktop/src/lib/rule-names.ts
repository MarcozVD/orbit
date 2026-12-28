import catalog from "../../../../rules/co/lawyer/terms.json" with { type: "json" };

const names = new Map([...catalog.data.defaults, ...catalog.data.terms].map(({ id, name }) => [id, name]));

export function ruleName(id: string): string {
  return names.get(id) ?? id;
}
