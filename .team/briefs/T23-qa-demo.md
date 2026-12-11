# T23 — QA de secciones como tableros (#24) → qa-demo (ronda 1)

**PR:** #24 (feat/t23-section-boards) · **Brief del builder:** `.team/briefs/T23-builder-app.md` · **Handoff:** `.team/handoffs/T23-builder-app.md`
Trabaja en tu copia de QA (no en el worktree del builder). Puerto 1420 lo usa la web de la persona: usa otro puerto para tu vite.

## Verificar
1. Criterios del brief T23: 6 secciones con tablero de cajas; añadir, quitar, redimensionar, mover (también con teclado), maximizar; persistencia por perfil y sección; Configuración, Sobre mí y Cuenta (plan Gratis, "Cambiar plan").
2. **Temblor:** a 100% de zoom, 1280×800 y 1920×1080, con cajas que fuercen barra vertical y horizontal a la vez (Calendario a la derecha). No debe oscilar. Graba antes/después si puedes.
3. Integraciones: "Google Calendar — próximamente"; chat compartido entre orbe y caja Chat.
4. **Obligatorio en la ventana de escritorio (Tauri)**, no solo en navegador: el temblor se ve allí; la app real es la de escritorio.
5. Claro/oscuro, contraste AA de textos principales, 0 errores de consola, `bash scripts/check.sh` verde.

## Entrega
`.team/handoffs/T23-qa-demo.md` con APROBADO o RECHAZADO (lista de fallos reproducibles) y capturas `.team/capturas/T23-qa-*.png`. Avisa al líder y al integrador.
