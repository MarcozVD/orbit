# T26a — builder-nucleo — HECHO

**Tiempo usado:** ~7 min de 45 · **Rama / commit:** `feat/t26a-profiles` / `7f20b66` · **PR:** [#30](https://github.com/MarcozVD/orbit/pull/30) · **Base:** `694d1db`.

## Qué se hizo

- Contador público (`profile:accountant`, `kind: accountant`) trae Clientes (`space:clientes-contables`), Obligaciones (`space:obligaciones`) y Documentos (`space:documentos`). Vocabulario cliente/obligación/vencimiento. El ID de Clientes es distinto al del espacio de Abogacía.
- Médica (`profile:doctor`, `kind: custom`) trae Pacientes (`space:pacientes`), Agenda (`space:agenda-medica`) y Controles (`space:controles`). Vocabulario paciente/pendiente/cita. Ambos perfiles tienen `available: true` y `rule_ids: []`.
- Seed con dos clientes y tres obligaciones, y dos pacientes por iniciales con dos citas de control y un pendiente de confirmación. Fechas de ejemplo relativas al día de la demo en Bogotá. Datos ficticios, sin información clínica.

## Evidencia y criterios de aceptación

- [x] `cargo test -p cli --bin orbit accountant_and_doctor_can_be_applied_and_show_seed_data` → prueba real de API verde. `/api/profiles` devuelve ambos disponibles, `POST /api/profiles/:id/apply` crea los tres espacios de cada uno y dos ejecuciones del seed dejan un solo conjunto de datos.
- [x] Edge con base demo temporal: «soy contador» abre Contador público y muestra «Conciliar movimientos del mes»; «soy médico» abre Médica y muestra «Control de seguimiento — A. R.». El selector también resolvió «soy médica», «soy abogada» y «soy estudiante» con el catálogo real.
- [x] `bash scripts/check.sh` → exit 0. Build, tests Rust y JS, Clippy, generación, typecheck y lint.

## Ruta de demo

- Paso 2 · Verificados en Edge la elección y los datos de muestra de ambos perfiles.

## Atajos tomados

Ninguno.

## Limpieza

- Demo y navegador de prueba detenidos. Base, credencial y archivos temporales propios retirados. El ZIP local de T17 permanece fuera de este PR.
