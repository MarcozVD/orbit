# T3 — builder-nucleo — HECHO

**Tiempo usado** · ~10 min de 150, según hora del brief y del commit.
**Rama / commit** · `feat/t3-rules` / `047c64b` (publicado en origin). [PR #1](https://github.com/MarcozVD/orbit/pull/1).

## Qué se hizo

- Crate `orbit-rules` en `crates/rules/` y tablas del calendario `co-judicial` en `rules/`, según el brief.
- Cálculo determinista en días hábiles, días calendario y meses. Devuelve fecha, norma, días contados, exclusiones con motivo y explicación en español.
- Cuatro reglas CGP con pruebas unitarias por regla y siete casos JSON. Festivos de 2026 y 2027 cotejados con los calendarios citados. Vacancia colectiva y Semana Santa documentadas en la tabla.
- Dependencias fijadas a las versiones del lockfile. `target/` excluido del control de versiones dentro del crate.

## Evidencia

- `cargo test --manifest-path crates/rules/Cargo.toml` → 7 pruebas unitarias y 1 prueba de integración que recorre 7 casos, 0 fallos.
- `cargo clippy --manifest-path crates/rules/Cargo.toml -- -D warnings` → 0 advertencias.
- `cargo fmt --manifest-path crates/rules/Cargo.toml -- --check` → verde.
- `cargo test --manifest-path crates/rules/Cargo.toml --test fixtures -- --nocapture` → caso (b) abajo.
- `scripts/check.sh` → NO EJECUTADO. El script de T1 todavía no estaba en la rama ni en el árbol principal al verificar.

## Criterio de aceptación

- [x] (a) Reposición sin festivos → 04/12/2026.
- [x] (b) Apelación de auto a partir del 04/12/2026 → 10/12/2026, con exclusión del festivo del 08/12/2026.
- [x] (c) Ejecutoria con vacancia 2026–2027 y Reyes observado el 11/01/2027 → 13/01/2027.
- [x] (d) Tres días calendario desde el 04/12/2026 → 07/12/2026. Tres días hábiles → 10/12/2026.
- [x] Clippy verde y seis archivos JSON con `source` no vacío. Siete casos con `validated_by: pending-lawyer`.
- [x] Explicación generada por el motor en el caso (b):

> Apelación de auto (CGP, art. 322): el plazo de 3 días hábiles desde el 04/12/2026 vence el 10/12/2026. Se excluyeron 3 días, entre ellos el 08/12/2026 (Inmaculada Concepción).

## Ruta de demo

- Paso 3 · Componente de cálculo verificado con datos reales de calendario y entradas de ejemplo.
- Paso 3 completo · NO EJECUTADO. Pendientes integración de voz, creación del ítem, panel y validación jurídica del caso.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `rules/tests/*.json`, `crates/rules/tests/fixtures.rs` | `HUECO` por validación jurídica pendiente | El brief autoriza entregar con `pending-lawyer` | Un abogado colombiano revisa insumos, fechas, exclusiones y norma de cada caso y se registra la validación |

## Preguntas abiertas

- Pendiente reverificación de QA del PR #1 tras D27.
- `co-judicial` cubre 2026–2027 y representa despachos sujetos a vacancia colectiva. El modelo de T3 cubre exclusiones de calendario, con fecha de notificación aportada por el llamador para días y fecha efectiva de inicio para meses.

## Limpieza

- Worktree limpio. Artefactos de Cargo bajo `crates/rules/target/`, ignorados. Sin procesos en ejecución.

## Corrección D27

- Fusionada feat/t1-base en feat/t3-rules. El paquete se llama rules y hereda dependencias y lints del workspace.
- El motor importa los tipos de orbit_core::deadline. Tablas y fixtures usan serde snake_case. Eliminados el lockfile local y la salida de depuración.
- cargo test -p rules pasó siete pruebas unitarias y una de integración que recorre siete casos JSON. cargo clippy -p rules --all-targets -- -D warnings pasó. El caso (b) conserva el 10/12/2026 y la exclusión del 08/12/2026.
- Corrección 047c64b publicada en PR #1 y fusionada en feat/t2-core. PR #1 pendiente de QA y merge a main.
