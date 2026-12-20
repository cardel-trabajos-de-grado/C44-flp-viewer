# FLP Assistant

**En línea:** https://flp-assistant-818127856033.us-central1.run.app

Une dos trabajos de grado dirigidos por Carlos Andrés Delgado Saavedra en la Universidad del Valle, sede Tuluá: FLP Viewer, de Jota Emilio López Ramírez y Esmeralda Rivas Guzmán, y el material de FLP Chat, de Juan Camilo Henao Gallego. El repositorio conserva el nombre del visor.

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=Esmeralda-RG_flp-viewer&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=Esmeralda-RG_flp-viewer)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=Esmeralda-RG_flp-viewer&metric=coverage)](https://sonarcloud.io/summary/new_code?id=Esmeralda-RG_flp-viewer)

Prototipo web educativo desarrollado como trabajo de grado en Ingeniería de Sistemas, Universidad del Valle sede Tuluá. Su propósito es apoyar la comprensión de los conceptos fundamentales de la asignatura **Fundamentos de Interpretación y Compilación de Lenguajes de Programación (FLP)** mediante la visualización interactiva de estructuras internas —árboles de sintaxis abstracta y ambientes de ejecución— generadas a partir de intérpretes implementados por los estudiantes en Racket/EOPL.

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI | React 19, Tailwind CSS v4, TypeScript 5 |
| Editor | Monaco Editor (`@monaco-editor/react` v4.7, cargado con `ssr: false`) |
| Layout | `react-resizable-panels` v4 (`Group` / `Separator`) |
| Intérprete | Racket (proceso externo vía `execFile`) |
| Empaquetado | JSZip (descarga del proyecto) |
| Package manager | pnpm |

---

## Especificación léxica

El modal de generación dispone de dos áreas de entrada: **Especificación Léxica** y **Gramática BNF**.

En el área léxica se escribe un nombre de token por línea. El generador reconoce los siguientes nombres predefinidos y los expande a las reglas SLLGEN correspondientes:

| Nombre | Descripción |
|---|---|
| `number` | Enteros positivos y negativos |
| `float` | Números decimales positivos y negativos |
| `identifier` | Identificadores alfanuméricos (letra o `$`, seguido de letras, dígitos, `?` o `$`) |
| `binary` | Literales binarios con prefijo `b` |
| `octal` | Literales octales con prefijo `0x` |
| `hex` | Literales hexadecimales con prefijo `hx` |
| `text` / `string` | Cadenas entre comillas dobles |

`whitespace` y `comment` (comentarios de línea con `%`) se incluyen siempre de forma automática.

Si el área léxica se deja vacía, se incluye el conjunto completo de tokens por defecto (`identifier`, `number`, `float`, `binary`, `octal`, `hex`).

Para un token no listado arriba, se puede escribir directamente la regla en notación SLLGEN comenzando con `(`:

```
(boolean ("true") boolean)
(boolean ("false") boolean)
```

---

## Integración con Racket

El intérprete no corre en el servidor Next.js — se delega a un proceso Racket externo por cada ejecución:

```mermaid
sequenceDiagram
    participant B as Navegador
    participant A as API Route (Next.js)
    participant R as Proceso Racket

    B->>A: POST /api/run { files[], testInput }
    A->>A: Escribe archivos en directorio temporal
    A->>A: Inyecta _runner.rkt
    A->>R: racket _runner.rkt "<expresión>"
    R->>R: Requiere grammar.rkt, environment.rkt, utils.rkt, main.rkt
    R->>R: Parsea con el stream-parser del estudiante
    R->>R: eval-program dentro de with-handlers
    R->>R: Serializa AST + resultado + frames a JSON
    R-->>A: stdout / stderr
    A-->>B: { steps[], stderr }
    B->>B: Actualiza AST, ambiente y consola
```

### Instrumentación del ambiente

`environment.rkt` incluye un bloque de tracking (delimitado por `FLP-VIEWER-TRACKING-START/END`) que monkey-patchea `extend-env` al cargarse el módulo. Cada llamada a `extend-env` registra un snapshot del ambiente en `_env-log`. El runner lee ese log al finalizar la evaluación e incluye los frames en el JSON de respuesta. Este bloque se elimina automáticamente al descargar el ZIP, dejando el archivo limpio para uso en DrRacket.

---

## Instalación y ejecución local

### Requisitos

- Node.js >= 20 y pnpm
- [Racket](https://racket-lang.org/) instalado y accesible en el PATH 

### Pasos

```bash
pnpm install

cp .env.example .env
# Editar .env y ajustar RACKET_BIN a la ruta del binario de Racket

pnpm dev
```

Abrir [http://localhost:3000](http://localhost:3000).

---

## Estructura del proyecto

```
app/
  api/run/          → API Route que invoca el proceso Racket
  components/       → Playground, Editor, AST, Ambiente, Consola, Modales
  lib/              → Generadores (BNF, grammar.rkt, main.rkt, environment.rkt)
  services/         → Cliente HTTP hacia /api/run
  types/            → Tipos TypeScript compartidos
examples/           → Plantillas de ejemplo (eopl-template, hola-mundo)
```

---

## Preguntas sobre el curso

La pestaña **Preguntar** del panel derecho es un chat sobre los temas del curso. Une el visor con [FLP Chat](https://github.com/cardel-trabajos-de-grado/C24-flp-chat-web), el trabajo de grado de Juan Camilo Henao Gallego, de donde vienen los 1118 fragmentos de videos, notas, presentaciones y código, sus vectores y las reglas del asistente.

El servicio de `ayuda/` recibe la pregunta en `POST /pregunta`, busca los cinco fragmentos más cercanos y se los pasa a un modelo. Recuerda los dos intercambios anteriores, que el navegador manda con cada pregunta. La respuesta enlaza sus fuentes y avisa cuando no sale del material.

| Orden | Modelo | Empresa |
|---|---|---|
| 1 | Gemini 3.1 Flash-Lite | Google |
| 2 | GPT-OSS 120B | Groq |
| 3 | Gemini 3.5 Flash-Lite | Google |

Si un modelo agota su cupo gratuito, tarda más de 12 segundos o falla, responde el siguiente. El orden se cambia con `AYUDA_MODELOS_CHAT`. Cuando alguien pide el código de una tarea, se descarta toda respuesta que traiga un bloque de código.

Las preguntas gastan del mismo cupo diario que las pistas y no se guardan. El botón del panel de administración apaga las dos cosas.

---

## Pistas para entender un error

Cuando una ejecución termina en error, la consola ofrece el botón **Ayúdame a entender**. La pista sale en un panel a la derecha, que se abre y se cierra con **Pista**, y se descubre en tres pasos: una pregunta, qué significa el mensaje y dónde mirar. No trae la solución ni código corregido.

Las pistas las escribe un modelo de lenguaje desde un servicio aparte, en `ayuda/`. El visor corre el código de quien lo usa, así que las claves de los modelos nunca están en su contenedor.

| Archivo | Qué hace |
|---|---|
| `ayuda/pista.mjs` | Instrucciones para el modelo y revisión de cada pista: descarta la que trae código nuevo o dice qué cambiar |
| `ayuda/modelo.mjs` | Modelos con nivel gratuito, en orden: Gemini 3.1 Flash-Lite, GPT-OSS 120B en Groq y Gemini 3.5 Flash-Lite |
| `ayuda/material.mjs`, `ayuda/buscador.mjs` | Preguntas sobre el curso: búsqueda en el material, instrucciones y revisión de la respuesta |
| `ayuda/limites.mjs` | Consultas por minuto y por día para cada dirección, y total del día |
| `ayuda/cuentas.mjs` | Cupos de invitados y de personas, registro de pistas, bloqueo y borrado |
| `ayuda/almacen.mjs` | Firestore por su API REST, y un almacén en memoria para cuando no hay cuentas |
| `ayuda/identidad.mjs` | Revisa la firma y el destinatario de los permisos de Firebase y de Google |
| `ayuda/analisis.mjs` | Cuenta las pistas de los últimos 30 días y le pide a un modelo de Groq que lea esos totales |
| `ayuda/panel.html`, `ayuda/panel.js` | Panel de administración, en `/panel` del servicio de pistas |
| `ayuda/evaluar.mjs` | Pide pistas para 13 errores típicos, provocados en un intérprete del curso |

El navegador quita los comentarios del código antes de enviarlo. El nivel gratuito de Gemini permite a Google usar lo enviado para mejorar sus productos, exige ser mayor de 18 años y no se puede ofrecer en la Unión Europea, el Reino Unido ni Suiza; el botón no aparece con una zona horaria europea.

```bash
GEMINI_API_KEY=... GROQ_API_KEY=... node ayuda/servidor.mjs   # puerto 8080
AYUDA_URL=http://localhost:8080 pnpm dev
```

Sin `AYUDA_URL` el visor funciona igual y no muestra el botón. Así se apaga la ayuda durante un parcial.

### Cuentas

Un invitado tiene 3 consultas al día, entre pistas y preguntas, por navegador, y entre todos los invitados hay 60. Quien entra con Google o GitHub tiene 30. El total diario es de 400.

De cada cuenta se guarda el nombre, el correo, el primer y el último ingreso y, por cada pista, la fecha, el ejemplo, la clase de error y hasta qué paso se abrió. El código no se guarda. Cada persona acepta estas condiciones antes de entrar y puede borrar su cuenta desde el visor.

El panel muestra las cuentas y su uso, bloquea, borra y apaga las pistas. Con `GROQ_API_KEY` ofrece además un análisis del grupo: el código hace los conteos, el modelo los interpreta sin recibir nombres, correos ni identificadores, y se descarta todo hallazgo con una cifra que no esté en los datos. Vive fuera del visor y usa un identificador de cliente de Google propio, de modo que un permiso tomado del visor no lo abre. El visor nunca recibe datos de otras personas y la base rechaza toda lectura desde el navegador (`firestore.rules`).

Para probar en local, con Java y los simuladores de Firebase:

```bash
pnpm simuladores                              # inicio de sesión y base de datos
GEMINI_API_KEY=... node ayuda/local.mjs       # pistas y panel en el puerto 8080
AYUDA_URL=http://localhost:8080 pnpm dev
```

Para publicar, en un proyecto de Google Cloud sin facturación:

1. Agregar Firebase al proyecto y activar el ingreso con Google y con GitHub. En los dominios autorizados va el del visor.
2. Crear en Google Cloud un cliente de OAuth de tipo aplicación web para el panel, con la dirección del servicio de pistas como origen de JavaScript.
3. Correr `scripts/preparar-cuentas.sh <proyecto del visor> <proyecto de las cuentas>`, que crea la base, publica las reglas y da acceso al servicio de pistas.
4. Desplegar con `AYUDA_PROYECTO`, `AYUDA_FIREBASE_CLAVE` (la clave web de Firebase), `AYUDA_PANEL_CLIENTE` y `AYUDA_ADMIN` (el correo de quien administra).

`scripts/desplegar.sh <proyecto>` publica los dos servicios en Cloud Run, con una instancia como máximo y el visor en una red sin salida a internet. El visor es el servicio `flp-assistant`; `flp-viewer`, su nombre anterior, solo redirige a la dirección nueva.
