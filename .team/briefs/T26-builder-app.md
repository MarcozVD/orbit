# T26 — Cinco módulos de oficio + tableros de contador y médica → builder-app (intento 1)

**Timebox:** 240 min · **Rama:** feat/t26-trade-modules (desde main con T23 dentro) · **Worktree:** el tuyo (`orbit-wt/t4b-app`)
**Objetivo:** que cada oficio se sienta hecho para él (D52). Fuente: `.team/investigacion/R1-modulos-por-carrera.md` (§1 hallazgos, §3 fichas, §4 transversales, §6 recomendación).
**Paso de demo:** 2 y 5

## Hacer (como cajas del tablero de T23, con el vocabulario del perfil)
1. **Ficha 360** (renderer `entity`): todo de un proyecto (proceso, cliente, paciente): ítems, vencimientos con rastro del cálculo, eventos, notas. Paciente: iniciales por defecto (L4.10).
2. **Semáforo por proyecto:** vencimientos del motor agrupados por proyecto con días restantes; clic abre el cálculo.
3. **Semana académica + plan de estudio:** rejilla semanal con los bloques que crea el asistente (paso 5 del video).
4. **Matriz de obligaciones** (renderer `matrix`): filas = clientes, columnas = meses, celdas = obligaciones y su estado. **Sin tabla DIAN** ni datos simulados: se llena a mano o con el asistente.
5. **Calculadora de oficio** (renderer `calculator`): fórmulas como datos en un JSON con 3 reales (OEE, caída de tensión, dosificación por peso) mostrando el rastro; cita la fuente de cada fórmula.
6. **Tablero por oficio:** `defaultBoard` con ramas para contador (Ficha 360, Matriz, Semáforo, Plan del día, Kanban) y médica (Ficha 360, Agenda, Semáforo, Plan del día); estudiante suma Semana académica; abogado suma Ficha 360 y Semáforo. Si R1 §6.3 (tablero como dato del perfil) sale barato, mejor.
7. Los 5 módulos en el catálogo "+ Añadir módulo" para cualquier sección.

## NO hacer
- Entidades o campos nuevos en `crates/*` (sin campo de dinero). Datos clínicos. Pre-acciones en pantalla (no existen aún).

## Criterio de aceptación
- [ ] Onboarding "soy contador" y "soy médica" arma su tablero propio (los perfiles los activa builder-nucleo en T26a).
- [ ] Los 5 módulos funcionan con datos del seed; claro/oscuro; tamaños S/M/L.
- [ ] Pruebas por renderer; `bash scripts/check.sh` verde. Capturas `.team/capturas/T26-*.png`.

## Entrega
PR + `.team/handoffs/T26-builder-app.md`.
