# T51 · Agentes en servidor (8 capas) + nube en Vercel + Orbit centrado por oficio (D77)

Pedido textual de la persona (2026-12-11 ~18:50):

"Con lo que se va a comenzar ahora va a ser con la parte que comenté anteriormente de los agentes, de que para el hablar sufriera un olama, para para las diferentes cosas, agentes con API. Eso es lo que vamos a hacer ahora. Vamos a definir las 8 capas que te había dicho Para que los agentes queden bien, queden bien configurados. Esa parte de los agentes va a estar montados en un servidor, que te voy a pasar las credenciales para que entres a configurar. Y El resto de la base de datos, de todo eso, va a estar en Vercel, que fue lo q ya habías hecho con Codex. Bien, ahora quiero más o menos centralizar la app porque sí siento que es bastante útil y no sé qué, pero lo que quiero decir es como el sentido de que cómo lo utilizaría un abogado, cómo lo utilizaría por lo menos yo ingeniero de sistema y así sucesivamente, o sea, centralizar el tema y que no se vaya solamente que sea como notas así súper general, sino que ya aterrizar más lo que se tiene."

## Lectura del líder
**Arquitectura de tres lugares**
1. **App de escritorio (Tauri):** interfaz, datos locales, **voz local** (reconocer y hablar con modelo liviano, tipo whisper.cpp/Piper; Ollama solo si aporta, ver R4).
2. **Servidor de agentes (el servidor de la persona):** servicio que aloja los **agentes con modelo por API** (leer, sintetizar, clasificar, proponer, dividir tarea, comunicarse entre sí) con las **8 capas**: ① prompt ② RAG ③ herramientas ④ accesos ⑤ guardias ⑥ caché ⑦ router (modelos y respaldo) ⑧ observabilidad.
3. **Vercel (`apps/cloud`, T48):** cuentas, planes Gratis/Pro/Equipos, base de datos, equipos, auditoría, derechos. Ya hecho en gran parte por Codex (PR #48, en pausa).
La app habla con (2) y (3); las claves de los modelos viven **solo en el servidor** (no en la app ni en el repo): así la persona sin conocimientos técnicos no configura nada.

## Credenciales del servidor (regla)
La persona las pasa **fuera del chat**: en un archivo local fuera del repo (`%USERPROFILE%\.config\orbit\servidor.env` o clave SSH en `%USERPROFILE%\.ssh\`), nunca pegadas en conversación, en el repo ni en los briefs. Quien configure el servidor (builder-conexiones) las lee de ahí y no las imprime. El líder no entra al servidor.

## Reparto
- **R4 (investigador, en curso):** voz local, modelo híbrido, capas y agentes. Se amplía: diseño de **cada una de las 8 capas** para el servicio de agentes (qué hace, cómo se configura, mínimo viable hoy) y cómo se reflejan los agentes en la app.
- **R5 (huecos, nuevo):** **Orbit por oficio.** Cómo lo usaría un abogado, un ingeniero de sistemas, un estudiante, contador, médica (y los demás perfiles de `docs/PERFILES.md`): un día de trabajo, 3 flujos propios, qué pantallas y datos usa, qué es genérico y qué es específico, qué agentes internos tendría cada uno. Insumo para menú por perfil (T45), plantillas del Inicio y guion del video.
- **Después de R4:** ADR del servicio de agentes + builder (conexiones/Codex) construye el corte mínimo; configuración del servidor cuando la persona entregue acceso.
- **T48 (Codex, nube Vercel):** se retoma cuando la cuota vuelva (20:38) y la persona lo indique; la persona revisa el despliegue.

## Honestidad de plazos
Congelamiento hoy 22:00; video mañana. Lo realista hoy: **diseño + R4 + R5 + ADR**, y a lo sumo un **corte mínimo** del servicio (router + prompt + guardias + caché + observabilidad con 2 agentes encadenados, leer → sintetizar). Lo que no entre se dice "próximamente" (L1).
