# T3 — Motor de vencimientos (perfil abogado, Colombia) con pruebas → builder-nucleo (intento 1)

**Timebox:** 150 min
**Rama:** feat/t3-rules · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t3-rules` (ya creado; trabaja ahí; `.team/` en el repo principal)
**Objetivo:** crate `crates/rules` determinista que calcula vencimientos con cálculo explicado, con tablas como datos y pruebas por regla, entregado por PR.
**Paso de demo que habilita:** 3 (el corazón del video: "tengo tres días" → fecha con norma y días excluidos)

## ENTRADAS
- `docs/IDEA.md` §7.3 · `LINEAMIENTOS.md` L2.4, L5.1, L8.2, L9.2, L3.4
- En paralelo, el integrador (T1) crea el workspace con `members = ["crates/*", ...]`: tu crate entra solo al hacer merge. **No crees `Cargo.toml` raíz ni toques nada fuera de `crates/rules/` y `rules/`.** Mientras tanto prueba con `cargo test --manifest-path crates/rules/Cargo.toml`.

## Hacer
1. `crates/rules` (lib, sin `[workspace]`). Deps preaprobadas: `serde`, `serde_json`, `chrono`, `thiserror`.
2. Tipos (T1 los copia a `CONTRATOS.md` §7; más adelante se moverán a `crates/core`):
   - `DeadlineRequest { start_date: NaiveDate, amount: u32, unit: Unit /* BusinessDays|CalendarDays|Months */, calendar: String /* "co-judicial" */, rule_id: Option<String> }`
   - `DeadlineResult { due_date: NaiveDate, rule: RuleRef { id, name, norm }, counted_days: Vec<NaiveDate>, excluded_days: Vec<ExcludedDay { date, reason: Weekend|Holiday|JudicialRecess, label }>, explanation_es: String }`
   - `fn compute(req, &Calendar) -> Result<DeadlineResult, RulesError>`; `Calendar::load(dir)` lee los JSON. Sin `unwrap()` fuera de tests.
3. Semántica de días hábiles judiciales (CGP art. 118): el término empieza a contar el día hábil siguiente a la notificación; se excluyen sábados, domingos, festivos y días de vacancia judicial. `explanation_es` en una o dos frases claras para alguien no técnico.
4. Datos con fuente citada (L9.2) en cada JSON (`"source"`):
   - `rules/co/holidays/2026.json` y `2027.json`: festivos de Colombia (Ley 51 de 1983 y fechas móviles). Verifícalos con una fuente oficial o fiable y cítala.
   - `rules/co/judicial-recess.json`: vacancia judicial colectiva 20 dic – 10 ene (Ley 270 de 1996, art. 146) y Semana Santa según corresponda; cita la norma.
   - `rules/co/lawyer/terms.json`: al menos recurso de reposición (3 días, art. 318 CGP), apelación de auto (3 días, art. 322 CGP), ejecutoria (3 días, art. 302 CGP), contestación de demanda en proceso verbal (20 días, art. 369 CGP). Cita artículo.
5. Pruebas (L5.1): `rules/tests/*.json` (casos: entrada + fecha esperada + días excluidos) y un test de Rust que los recorre todos, más tests unitarios por regla. Incluye obligatoriamente: (a) caso simple sin festivos; (b) caso que cruza un festivo (p. ej. notificación vie 4 dic 2026 → excluye mar 8 dic); (c) caso que cruza la vacancia 2026–2027 y el festivo de Reyes 2027; (d) calendario vs hábiles. Marca cada caso con `"validated_by": "pending-lawyer"` (HUECO: falta validación de abogado).
6. Commits pequeños (inglés, Conventional Commits, `Co-Authored-By` de tu modelo), `git push -u origin feat/t3-rules`, `gh pr create --base main` con enlace al handoff. **No hagas merge.**
7. Handoff en `C:/Users/mvale/Documents/orbit/.team/handoffs/T3-builder-nucleo.md` (PROTOCOLO §6).

## NO hacer
- Nada fuera de `crates/rules/` y `rules/`. Ni API, ni store, ni interfaz. No cambies los nombres de los tipos sin `CONTRATO` en `.team/canal.md`.

## Criterio de aceptación
- [ ] `cargo test --manifest-path crates/rules/Cargo.toml` verde, con los casos (a)–(d) (salida en el handoff)
- [ ] `cargo clippy --manifest-path crates/rules/Cargo.toml -- -D warnings` verde
- [ ] Cada JSON de `rules/` con `"source"`
- [ ] `explanation_es` legible del caso (b) pegado en el handoff

## Atajos permitidos
- Casos sin validación de abogado, marcados `pending-lawyer` y declarados en el handoff.
