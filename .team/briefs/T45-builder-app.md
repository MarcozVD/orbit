# T45 — Menú lateral por perfil y vistas añadibles → builder-app (intento 1)

**Va dentro de T42** (refactor, desde las 13:00 con Opus 5.5): incorporar estos requisitos al sistema, no como parche aparte. Decisión D64.
La persona: "si cambio de materia el menú sigue siendo el mismo; quiero poder añadir vistas al menú". 
## Hacer
1. **Menú por perfil:** cada perfil declara su menú por defecto en `profiles.json` (R2/T44 lo definen: abogado → Procesos, Audiencias, Términos, Proyectos…; ingeniería de sistemas → Proyectos, Agentes, Flujos…). Cambiar de perfil cambia el menú, con transición.
2. **Añadir vistas al menú:** botón "+ Añadir vista" en la barra lateral abre un catálogo (shadcn Command/Dialog) con las vistas disponibles (universales + las del oficio); añadir, quitar y reordenar (arrastrar con transición). Guardado por perfil.
3. **Agentes y Flujos como vistas activables** para cualquier perfil (no solo desarrolladores): la persona los activa desde el catálogo cuando trabaja con agentes. Si no hay LLM propio conectado, la vista lo ofrece (enlaza a T43).
4. **Módulos propios del oficio** (T44): cada vista deja huecos fijos donde se montan.
## Criterio
Capturas en escritorio: abogado vs ingeniería de sistemas con menús distintos; añadir y quitar una vista; check.sh verde.
