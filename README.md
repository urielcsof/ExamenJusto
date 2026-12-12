# ExamenJusto

Aplicación de escritorio para Windows que audita reactivos de examen de opción múltiple antes de aplicarlos: detecta errores de construcción, propone correcciones y marca los reactivos que discriminan mal después de la aplicación. Todo local, con base de datos y registros en la computadora.

## El problema

Un reactivo mal redactado no mide lo que el alumno sabe: mide si adivinó lo que el docente quiso decir. La Facultad de Medicina de la UNAM (Rivera Jiménez, 2018) evaluó reactivos de opción múltiple y encontró que entre el 31 y el 40 % necesitaban modificarse, y que los errores de elaboración pueden cambiar la decisión de aprobación de un alumno. ExamenJusto hace esa revisión antes de aplicar el examen, no después.

## Qué hace

**Antes del examen — auditoría del banco de reactivos**

- Importa bancos de reactivos desde Excel (.xlsx) o CSV, con plantilla descargable y datos de ejemplo precargados.
- Revisa cada reactivo contra reglas de construcción y lo marca con semáforo: bien, observación o problema grave.
- Detecta, entre otros: doble negación, negación sin resaltar, «todas las anteriores», respuesta correcta notablemente más larga que los distractores, pistas por repetición de palabra clave, distractores implausibles, opciones duplicadas, desbalance de claves, enunciados demasiado largos y falta de resultado de aprendizaje o nivel cognitivo.
- Cada hallazgo se explica en lenguaje claro con una sugerencia concreta de corrección, y el reactivo se puede corregir en el editor integrado; al guardar, se vuelve a auditar al instante.

**Después del examen — análisis de resultados**

- Importa las respuestas de los alumnos desde Excel o CSV.
- Calcula por reactivo el índice de dificultad (porcentaje de aciertos) y el índice de discriminación (tercio superior contra tercio inferior).
- Marca en rojo los reactivos que discriminan al revés —aciertan más los alumnos débiles que los fuertes, señal de posible clave errónea— y en amarillo los que todos aciertan o todos fallan.

**Todo en la computadora**

- Base de datos local SQLite: bancos, reactivos, auditorías, historial de correcciones y aplicaciones de examen quedan registrados con fecha y hora.
- Pantalla de registros para consultar el historial completo y comparar el mismo examen entre aplicaciones distintas.
- Respaldo completo de la base de datos en un solo archivo, exportable e importable para cambiar de equipo.
- Sin cuentas, sin nube, sin servidor: ningún examen sale de la computadora. Funciona sin internet.

## Tecnología

- Electron (aplicación de escritorio instalable en Windows)
- React 19 + TypeScript + Vite
- Tailwind CSS
- SQLite local (sql.js)
- SheetJS (xlsx) para importación y exportación en Excel/CSV

## Desarrollo

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev          # interfaz en http://localhost:3000
npm run electron:dev # ventana de escritorio en modo desarrollo
```

## Generar el instalable de Windows

```bash
npm run electron:build:win
```

El instalable se genera con electron-builder según la configuración de `electron-builder.json`.

## Licencia

Apache License 2.0. Ver el archivo [LICENSE](LICENSE).

Copyright 2026 Uriel Chávez Sánchez.
