import {
  AnalisisReactivoResultado,
  EstadoPsicometrico,
  LetraOpcion,
  Reactivo,
  RespuestaAlumno,
  Semaforo,
} from '../types';

export interface ResumenAnalisisAplicacion {
  totalAlumnos: number;
  promedioGeneral: number;
  analisis: AnalisisReactivoResultado[];
}

/**
 * Calcula dificultad (% de aciertos) y discriminación (tercio alto vs tercio bajo)
 * para cada reactivo, con explicaciones claras sin fórmulas visibles.
 */
export function analyzeStudentResponses(
  reactivos: Reactivo[],
  respuestasAlumnos: RespuestaAlumno[]
): ResumenAnalisisAplicacion {
  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);
  const totalAlumnos = respuestasAlumnos.length;

  if (totalAlumnos === 0 || ordenados.length === 0) {
    return {
      totalAlumnos: 0,
      promedioGeneral: 0,
      analisis: [],
    };
  }

  // 1. Calificación total de cada alumno
  const alumnosConPuntaje = respuestasAlumnos.map((al) => {
    let aciertosAlumno = 0;
    for (const r of ordenados) {
      const resp = (al.respuestas[r.orden] || '').trim().toUpperCase();
      if (resp === r.respuesta_correcta) {
        aciertosAlumno++;
      }
    }
    return {
      ...al,
      puntaje: aciertosAlumno,
      porcentaje: (aciertosAlumno / ordenados.length) * 100,
    };
  });

  const promedioGeneral = Math.round(
    alumnosConPuntaje.reduce((s, a) => s + a.porcentaje, 0) / totalAlumnos
  );

  // 2. Ordenar de mayor a menor puntaje para separar tercio alto y tercio bajo
  const ordenadosPorPuntaje = [...alumnosConPuntaje].sort((a, b) => b.puntaje - a.puntaje);
  const tamTercio = Math.max(1, Math.round(totalAlumnos / 3));
  const tercioAlto = ordenadosPorPuntaje.slice(0, tamTercio);
  const tercioBajo = ordenadosPorPuntaje.slice(totalAlumnos - tamTercio);

  // 3. Evaluar cada reactivo
  const analisis: AnalisisReactivoResultado[] = ordenados.map((r) => {
    const conteoOpciones = { A: 0, B: 0, C: 0, D: 0, sinResponder: 0 };
    let aciertos = 0;

    for (const al of alumnosConPuntaje) {
      const resp = (al.respuestas[r.orden] || '').trim().toUpperCase();
      if (resp === 'A' || resp === 'B' || resp === 'C' || resp === 'D') {
        conteoOpciones[resp as LetraOpcion]++;
      } else {
        conteoOpciones.sinResponder++;
      }
      if (resp === r.respuesta_correcta) {
        aciertos++;
      }
    }

    const porcentajeAciertos = Math.round((aciertos / totalAlumnos) * 100);

    const aciertosAlto = tercioAlto.filter(
      (al) => (al.respuestas[r.orden] || '').trim().toUpperCase() === r.respuesta_correcta
    ).length;
    const aciertosBajo = tercioBajo.filter(
      (al) => (al.respuestas[r.orden] || '').trim().toUpperCase() === r.respuesta_correcta
    ).length;

    const pctAlto = Math.round((aciertosAlto / tamTercio) * 100);
    const pctBajo = Math.round((aciertosBajo / tamTercio) * 100);
    const indiceDiscriminacion = Number(((aciertosAlto - aciertosBajo) / tamTercio).toFixed(2));

    let semaforo: Semaforo = 'verde';
    let estado: EstadoPsicometrico = 'adecuado';
    let etiquetaEstado = 'Funcionamiento adecuado';
    let explicacionClara =
      `Los alumnos con mejor calificación general acertaron este reactivo con mayor frecuencia (${pctAlto}%) que los de menor calificación (${pctBajo}%).`;
    let recomendacion = 'Este reactivo distingue bien el nivel de dominio y puede conservarse en el banco.';

    if (indiceDiscriminacion < 0) {
      semaforo = 'rojo';
      estado = 'discrimina_reves';
      etiquetaEstado = 'Discrimina al revés';
      explicacionClara = `Acertaron más los alumnos con menor calificación general (${pctBajo}%) que quienes obtuvieron mejores resultados en el examen (${pctAlto}%). Esto suele indicar que la respuesta marcada como correcta podría estar equivocada o que el enunciado confunde a quien sí estudió.`;
      recomendacion =
        'Revisa de inmediato la clave correcta y la redacción de la pregunta antes de calificar definitivamente o volver a aplicar este examen.';
    } else if (porcentajeAciertos >= 95) {
      semaforo = 'amarillo';
      estado = 'revisar_extremo';
      etiquetaEstado = 'Casi todos aciertan';
      explicacionClara = `Prácticamente todo el grupo respondió correctamente (${porcentajeAciertos}% de aciertos). Aunque es positivo si se trata de un contenido básico, el reactivo no ayuda a diferenciar niveles de aprendizaje.`;
      recomendacion =
        'Verifica si los distractores son demasiado obvios o si conviene aumentar ligeramente el nivel de reto en futuras aplicaciones.';
    } else if (porcentajeAciertos <= 10) {
      semaforo = 'amarillo';
      estado = 'revisar_extremo';
      etiquetaEstado = 'Casi todos fallan';
      explicacionClara = `Muy pocos estudiantes lograron acertar (${porcentajeAciertos}% de aciertos). Puede deberse a un tema que requiere reforzarse en clase, una pregunta confusa o una clave mal registrada.`;
      recomendacion =
        'Revisa que la clave correcta coincida con lo enseñado y confirma si el contenido se cubrió suficientemente antes del examen.';
    } else if (indiceDiscriminacion < 0.15) {
      semaforo = 'amarillo';
      estado = 'revisar_extremo';
      etiquetaEstado = 'Baja diferenciación';
      explicacionClara = `Tanto los alumnos con mejores calificaciones (${pctAlto}%) como los de menor desempeño (${pctBajo}%) acertaron en proporciones muy parecidas, por lo que el reactivo apenas distingue quién domina el tema.`;
      recomendacion =
        'Revisa si existe ambigüedad en las opciones o si dos alternativas pueden parecer igualmente válidas.';
    }

    return {
      reactivoId: r.id,
      orden: r.orden,
      pregunta: r.pregunta,
      respuestaCorrecta: r.respuesta_correcta,
      totalRespuestas: totalAlumnos,
      aciertos,
      porcentajeAciertos,
      aciertosTercioAlto: pctAlto,
      aciertosTercioBajo: pctBajo,
      indiceDiscriminacion,
      semaforo,
      estado,
      etiquetaEstado,
      explicacionClara,
      recomendacion,
      conteoOpciones,
    };
  });

  return {
    totalAlumnos,
    promedioGeneral,
    analisis,
  };
}

/**
 * Genera respuestas simuladas realistas de 30 alumnos para el banco actual.
 * Garantiza que un reactivo discrimine al revés a propósito y otro sea muy fácil
 * para demostrar las alertas roja y amarilla.
 */
export function generateSampleStudentResponses(
  reactivos: Reactivo[],
  variante: 'primera' | 'segunda' = 'primera'
): { grupo: string; fecha: string; respuestas: RespuestaAlumno[] } {
  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);
  const totalAlumnos = 30;
  const letras: LetraOpcion[] = ['A', 'B', 'C', 'D'];

  // Generador determinista reproducible para consistencia pedagógica
  let seed = variante === 'primera' ? 4217 : 9823;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const nombres = [
    'Sofía Hernández', 'Mateo López', 'Valentina García', 'Santiago Martínez', 'Camila Rodríguez',
    'Sebastián González', 'Ximena Pérez', 'Leonardo Sánchez', 'Regina Ramírez', 'Diego Cruz',
    'María José Flores', 'Emiliano Gómez', 'Renata Morales', 'Daniel Vázquez', 'Victoria Reyes',
    'Alejandro Jiménez', 'Natalia Torres', 'Gael Díaz', 'Luciana Gutiérrez', 'Nicolás Ruiz',
    'Fernanda Mendoza', 'Iker Aguilar', 'Mariana Ortiz', 'Matías Castillo', 'Andrea Romero',
    'Ángel Herrera', 'Paula Medina', 'Bruno Vargas', 'Abril Castro', 'Lucas Navarro',
  ];

  // Elegimos reactivo 4 (o el índice 3 si hay >=4, sino el último) para discriminar al revés
  const indiceReves = ordenados.length >= 4 ? 3 : Math.max(0, ordenados.length - 1);
  // Elegimos reactivo 7 (o índice 1) para ser "casi todos aciertan" (amarillo)
  const indiceMuyFacil = ordenados.length >= 7 ? 6 : ordenados.length >= 2 ? 1 : -1;

  const respuestas: RespuestaAlumno[] = [];

  for (let i = 0; i < totalAlumnos; i++) {
    // Nivel de desempeño base del alumno: primeros 10 altos, 10 medios, 10 bajos
    const habilidad =
      i < 10 ? 0.88 : i < 20 ? 0.62 : 0.28;

    const mapa: Record<number, string> = {};

    ordenados.forEach((r, idx) => {
      const correcta = r.respuesta_correcta;
      const incorrectas = letras.filter((l) => l !== correcta);
      const distractorFuerte = incorrectas[0];

      if (idx === indiceReves) {
        // Reactivo diseñado para discriminar al revés:
        // En primera aplicación: alumnos de alto rendimiento fallan casi todos (10%) y bajo rendimiento aciertan (80%).
        // En segunda aplicación: comportamiento corregido para poder ver la mejora en el comparador.
        if (variante === 'primera') {
          const acierta = i < 10 ? i === 9 : i < 20 ? i % 2 === 0 : i < 28;
          mapa[r.orden] = acierta ? correcta : distractorFuerte;
        } else {
          const acierta = i < 10 ? i < 8 : i < 20 ? i % 2 === 0 : i < 22;
          mapa[r.orden] = acierta ? correcta : distractorFuerte;
        }
      } else if (idx === indiceMuyFacil) {
        // Prácticamente todos aciertan (100% / 97%) -> alerta amarilla
        const acierta = variante === 'primera' ? true : i !== 29;
        mapa[r.orden] = acierta ? correcta : incorrectas[0];
      } else {
        // Comportamiento saludable: los alumnos de mayor habilidad aciertan mucho más
        const ajusteVariante = variante === 'segunda' ? 0.05 : 0;
        const dificultadBase = 0.05 * ((idx % 3) - 1);
        const prob = Math.min(0.95, Math.max(0.12, habilidad + dificultadBase + ajusteVariante));
        mapa[r.orden] = rand() < prob ? correcta : incorrectas[Math.floor(rand() * 3)];
      }
    });

    respuestas.push({
      alumno: nombres[i % nombres.length],
      respuestas: mapa,
    });
  }

  // Mezclamos el orden de filas de alumnos para que parezca una lista de grupo real
  const mezclados = respuestas
    .map((item, idx) => ({ item, clave: ((idx * 13 + 7) % 30) }))
    .sort((a, b) => a.clave - b.clave)
    .map((x) => x.item);

  const hoy = new Date();
  if (variante === 'segunda') {
    hoy.setDate(hoy.getDate() + 1);
  }
  const fecha = hoy.toISOString().slice(0, 10);

  return {
    grupo: variante === 'primera' ? '3°A Matutino (Ejemplo)' : '3°B Vespertino (Ejemplo)',
    fecha,
    respuestas: mezclados,
  };
}
