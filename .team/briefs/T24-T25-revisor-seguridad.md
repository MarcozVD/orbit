# T24+T25 — Revisión P2 a posteriori → revisor-seguridad

Ya fusionados en main (c3604c5) por decisión de la persona tras probarlos en escritorio (D53). Revisa L4 sobre `git diff 9c60e8e..c3604c5 -- apps/desktop/src/assistant packages/ui/src/assistant`:
- Flujos: que nunca se ejecute texto del modelo; pasos validados contra el esquema de cada herramienta; confirmación antes de acciones que crean/mueven; localStorage sin datos sensibles.
- Voz: audio solo en memoria, nada en disco ni logs; permisos de micrófono; la clave de Groq nunca llega al frontend.
Entrega `.team/handoffs/T24-T25-revisor-seguridad.md` con APROBADO o hallazgos (archivo:línea, severidad, arreglo).
