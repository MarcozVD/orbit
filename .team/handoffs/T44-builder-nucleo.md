# T44 — builder-nucleo — HECHO

**Tiempo usado** ~20 min de 240 · **Rama / commit** `feat/t44-trade-engines` / `c9bdd17` · **Base** `a7c5a3a` · **PR** [#42](https://github.com/MarcozVD/orbit/pull/42).

## Qué se hizo

- Abogado. Radar por proceso con estado, fecha y cálculo judicial guardado. Ficha con actuaciones y próximo término pendiente. Agenda de audiencias con lista de preparación enlazada a tareas y guardada por la API.
- Estudiante. Nota necesaria y promedio ponderado según la escala y los pesos ingresados. Carga semanal con estimaciones faltantes y detección de horarios superpuestos. Plan visible de bloques reservados o sugeridos, incluidos los creados por T36.
- Contador. Matriz cliente por obligación y semáforo de las obligaciones registradas. Tabla DIAN 2026 para IVA bimestral, IVA cuatrimestral y anticipo de régimen simple. Guarda solo el dígito que hace falta para la consulta. La tabla declara fuente, fecha de consulta y `validated_by: pending-accountant`.
- Médica. Agenda y seguimiento con pacientes ficticios del seed, iniciales por defecto y aviso de privacidad. Recordatorio local con título genérico 15 min antes del control.
- Los cuatro paquetes de `crates/store/data/profiles.json` declaran `trade_modules` y `default_menu`. T42/T45 puede leerlos con `tradeCatalog(profileId)` en `apps/desktop/src/lib/trade-catalog.ts`. Los módulos nuevos llegan una vez a layouts anteriores sin perder ajustes. El contrato Profile de la API conserva sus campos actuales.

## Evidencia

- `node --test apps/desktop/test/trade-engines.test.mjs apps/desktop/test/trade.test.mjs` → 27/27.
- `pnpm --filter desktop typecheck` → verde en el pase inicial.
- Impeccable en modo Operate. Componentes de `@orbit/ui`, espaciado y superficies del tablero vigente. Detector mecánico de los cuatro componentes de oficio → `[]`.
- [Calendario tributario DIAN 2026](https://www.dian.gov.co/Calendarios/Calendario_Tributario_2026.pdf). El alcance registrado comprende tres obligaciones del calendario y sus periodos publicados. La persona selecciona el régimen y el período.
- **Tauri con base temporal.** Casos abiertos desde Hoy. Abogado: norma, días contados y excluidos en «Ver cálculo», y tarea de preparación persistente. Estudiante: cruce de clase y asesoría, bloque del seed, nota necesaria con decimal ingresado. Contador: fecha del seed y nuevo registro DIAN para NIT terminado en 8. Médica: iniciales, recordatorio persistente y seguimiento completado. Capturas locales en la carpeta de ejecución indicada por `%TEMP%/orbit-t44-qa-dir.txt`.
- `scripts/check.sh` con Git Bash en Windows → exit 0 a `c9bdd17`. Build y pruebas Rust, Clippy, tipos sin drift, typecheck, lint y 164/164 pruebas de escritorio. Registro `%TEMP%/orbit-t44-check-final.log`. Se actualizó la prueba de idempotencia del seed para que incluya las dos obligaciones nuevas y compruebe su fecha y referencia.

## Criterio de aceptación

- [x] Dos o tres módulos por perfil y casos conocidos por motor.
- [x] Catálogo por perfil en `profiles.json`.
- [x] Check final del PR.
- [x] Prueba nativa con seed en Windows, claro y oscuro.

## Ruta de demo

- La interfaz de cálculo usa el motor CGP existente. No se cambiaron reglas jurídicas ni contratos HTTP.
- Las pruebas del gate incluyen los casos de plazos marcados `pending-lawyer` y las suites de planificación y avisos.

## Atajos tomados

| Ubicación | Alcance | Motivo |
| --- | --- | --- |
| Tabla DIAN | 2026 para tres obligaciones. Otros regímenes y periodos no tienen fecha en esta tabla. | Usar únicamente datos publicados y revisados. |
| Seguimiento médico | Agenda y tareas del seed con pacientes ficticios. | Módulo de organización personal, sin datos clínicos reales en QA. |

## Preguntas abiertas

- R2 aún no estaba publicado al abrir #42. El menú declara rutas que existen y T42/T45 puede ajustar entradas y orden cuando llegue R2.
- Validación de los casos de ley por profesionales de cada oficio.

## Limpieza

Prueba aislada con base y perfil de WebView2 temporales. Se cerraron la ventana de prueba y sus servicios en 19744–19746. Evidencia y base aislada conservadas para reproducir la revisión. El aviso médico se verificó como recordatorio registrado; su entrega minutos antes de la cita queda para QA de avisos.
