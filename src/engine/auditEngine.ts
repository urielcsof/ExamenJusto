import {
  DistribucionClaves,
  Hallazgo,
  LetraOpcion,
  Reactivo,
  ReactivoAuditado,
  ResultadoAuditoriaBanco,
  Semaforo,
} from '../types';

const SPANISH_STOPWORDS = new Set([
  'cual', 'cuales', 'como', 'donde', 'cuando', 'quien', 'quienes', 'porque',
  'siguiente', 'siguientes', 'afirmacion', 'afirmaciones', 'opcion', 'opciones',
  'respuesta', 'correcta', 'correcto', 'incorrecta', 'incorrecto', 'verdadera',
  'verdadero', 'falsa', 'falso', 'pregunta', 'enunciado', 'inciso', 'incisos',
  'describe', 'define', 'corresponde', 'representa', 'identifica', 'indica',
  'explica', 'senala', 'menciona', 'refiere', 'pertenece', 'considera',
  'principal', 'principales', 'funcion', 'proceso', 'sistema', 'parte', 'partes',
  'mayor', 'menor', 'mejor', 'entre', 'sobre', 'para', 'segun', 'tiene', 'tienen',
  'puede', 'pueden', 'hacer', 'forma', 'manera', 'ejemplo', 'caracteristica',
  'caracteristicas', 'elemento', 'elementos', 'factor', 'factores', 'nivel',
  'niveles', 'grupo', 'grupos', 'casos', 'datos', 'valor', 'valores', 'campo',
  'respecto', 'acerca', 'mediante', 'durante', 'dentro', 'fuera', 'hacia', 'hasta',
  'desde', 'antes', 'despues', 'todos', 'todas', 'algun', 'alguna', 'algunos',
  'algunas', 'ningun', 'ninguna', 'otros', 'otras', 'mismo', 'misma', 'estos',
  'estas', 'aquel', 'aquella', 'siempre', 'nunca', 'jamas', 'excepto', 'tambien',
  'menos', 'mucho', 'mucha', 'poco', 'poca', 'tanto', 'tanta', 'estar', 'siendo',
  'haber', 'habia', 'fueron', 'seria', 'deben', 'deber', 'existe', 'existen',
  'ocurre', 'ocurren', 'resulta', 'utiliza', 'emplea', 'produce', 'genera',
  'permite', 'permite', 'permite', 'llamado', 'llamada', 'denominado', 'denominada',
  'denomina', 'conoce', 'conoce', 'papel', 'cuerpo', 'cambios', 'cambio', 'estado',
  'estados', 'tipos', 'clases', 'clase', 'unidad', 'unidades', 'medida', 'relaciones',
  'relacion', 'efecto', 'efectos', 'causa', 'causas', 'origen', 'final', 'inicial',
  'total', 'general', 'comun', 'diferente', 'diferentes', 'distinto', 'distintos',
  'mayoria', 'minoria', 'primero', 'primera', 'segundo', 'segunda', 'tercero',
]);

const NONSENSE_WORDS = new Set([
  'hola', 'nada', 'nose', 'no se', 'ninguno', 'ninguna', 'n/a', 'na', 'xyz',
  'asdf', 'qwerty', 'prueba', 'test', 'xxx', 'jaja', 'jajaja', 'patata', 'pan',
  'perro', 'gato', 'equis', 'cualquiera', 'otro', 'otra', 'ningun', 'nosee',
]);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getWordList(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];
  return clean
    .replace(/[¿?¡!.,;:()[\]"'«»—–-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function extractKeywords(text: string): string[] {
  const normalized = normalizeText(text);
  const words = normalized.split(' ').filter((w) => w.length >= 5 && !SPANISH_STOPWORDS.has(w));
  return Array.from(new Set(words));
}

function spanishSingularBase(word: string): string {
  if (word.length >= 6 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length >= 5 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function textContainsKeyword(optionText: string, keyword: string): boolean {
  const normalizedOption = normalizeText(optionText);
  const optionTokens = normalizedOption.split(' ').filter((w) => w.length >= 4);
  if (optionTokens.includes(keyword)) return true;

  const kwBase = spanishSingularBase(keyword);
  return optionTokens.some((tok) => {
    const tokBase = spanishSingularBase(tok);
    if (tokBase === kwBase) return true;
    // Coincidencia de género (ej. fotosintetico / fotosintetica) con misma longitud
    if (
      tokBase.length >= 6 &&
      tokBase.length === kwBase.length &&
      tokBase.slice(0, -1) === kwBase.slice(0, -1) &&
      /[oa]$/.test(tokBase) &&
      /[oa]$/.test(kwBase)
    ) {
      return true;
    }
    return false;
  });
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function stringSimilarity(a: string, b: string): number {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const maxLen = Math.max(na.length, nb.length);
  const levSim = 1 - levenshteinDistance(na, nb) / maxLen;

  const setA = new Set(na.split(' '));
  const setB = new Set(nb.split(' '));
  let inter = 0;
  setA.forEach((w) => {
    if (setB.has(w)) inter++;
  });
  const union = setA.size + setB.size - inter;
  const jaccard = union > 0 ? inter / union : 0;

  return Math.max(levSim, jaccard);
}

/**
 * Audita un reactivo individual aplicando las reglas 1 a 7, 9 y 10.
 */
export function auditReactivo(reactivo: Reactivo): ReactivoAuditado {
  const hallazgos: Hallazgo[] = [];
  const pregunta = (reactivo.pregunta || '').trim();
  const preguntaNorm = normalizeText(pregunta);

  const opciones: Array<{ letra: LetraOpcion; texto: string }> = [
    { letra: 'A', texto: (reactivo.opcion_a || '').trim() },
    { letra: 'B', texto: (reactivo.opcion_b || '').trim() },
    { letra: 'C', texto: (reactivo.opcion_c || '').trim() },
    { letra: 'D', texto: (reactivo.opcion_d || '').trim() },
  ];

  // REGLA 1: Doble negación
  const dobleNegacionPatrones = [
    /\bno\s+(?:es|son|fue|fueron|seria|resulta|parece|esta|estan)\s+(?:incorrect[oa]s?|fals[oa]s?|invalid[oa]s?|imposibles?|improbables?|inciert[oa]s?|inexact[oa]s?|inadecuad[oa]s?|incomplet[oa]s?|inexistentes?|errone[oa]s?|negativ[oa]s?)\b/,
    /\bno\s+(?:deja|dejan)\s+de\b/,
    /\bno\s+carece\w*\b/,
    /\b(?:nunca|jamas|ningun[oa]?|tampoco|excepto)\b[^?.!]{0,40}\bno\b/,
    /\bno\b[^?.!]{0,30}\b(?:nunca|jamas|ningun[oa]?|tampoco|excepto|sin)\b/,
    /\bno\s+es\s+(?:cierto|verdad|verdadero)\s+que\s+no\b/,
    /\b(?:incorrect[oa]|fals[oa]|excepto)\b[^?.!]{0,30}\b(?:incorrect[oa]|fals[oa]|no|ningun[oa]?)\b/,
  ];

  const tieneDobleNegacion = dobleNegacionPatrones.some((rx) => rx.test(preguntaNorm));
  if (tieneDobleNegacion) {
    hallazgos.push({
      reglaId: 'doble_negacion',
      codigo: 1,
      titulo: 'Doble negación en el enunciado',
      severidad: 'problema',
      queSeDetecto: 'El enunciado combina dos expresiones negativas (por ejemplo, "no es incorrecta" o "no es falso").',
      porQueEsProblema:
        'Las dobles negaciones confunden al estudiante y evalúan habilidad para descifrar un trabalenguas en lugar del conocimiento de la materia.',
      sugerencia:
        'Reescribe la pregunta en forma afirmativa directa. Por ejemplo, cambia "NO es incorrecta" por "es correcta".',
    });
  }

  // REGLA 2: Negación sin resaltar (solo si no quedó ya cubierta como doble negación o si hay negación en minúsculas)
  if (!tieneDobleNegacion) {
    const negacionesSinResaltar: string[] = [];
    const regexNegacionMinuscula = /(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ*])(no|nunca|excepto|jamás|jamas)(?![A-Za-zÁÉÍÓÚÜÑáéíóúüñ*])/g;
    let match: RegExpExecArray | null;
    while ((match = regexNegacionMinuscula.exec(pregunta)) !== null) {
      negacionesSinResaltar.push(match[1]);
    }

    if (negacionesSinResaltar.length > 0) {
      const lista = Array.from(new Set(negacionesSinResaltar)).map((w) => `"${w}"`).join(', ');
      hallazgos.push({
        reglaId: 'negacion_sin_resaltar',
        codigo: 2,
        titulo: 'Negación sin resaltar',
        severidad: 'observacion',
        queSeDetecto: `El enunciado utiliza ${lista} en minúsculas sin ningún énfasis visual.`,
        porQueEsProblema:
          'Bajo presión de tiempo, muchos estudiantes pasan por alto una negación discreta y responden buscando la opción verdadera.',
        sugerencia:
          'Si la negación es indispensable, escríbela en MAYÚSCULAS (por ejemplo: NO, NUNCA o EXCEPTO), o reformula la pregunta en sentido afirmativo.',
      });
    }
  }

  // REGLA 3: "Todas las anteriores" o "Ninguna de las anteriores"
  const opcionesProhibidas: LetraOpcion[] = [];
  const regexTodasNinguna =
    /\b(todas?\s+las\s+(?:opciones\s+)?anteriores|ningun[ao]\s+de\s+las\s+(?:opciones\s+)?anteriores|todas?\s+son\s+correctas|ningun[ao]\s+es\s+correcta|ambas\s+son\s+correctas|a\s+y\s+b\s+son\s+correctas)\b/;
  for (const op of opciones) {
    if (regexTodasNinguna.test(normalizeText(op.texto))) {
      opcionesProhibidas.push(op.letra);
    }
  }
  if (opcionesProhibidas.length > 0) {
    hallazgos.push({
      reglaId: 'todas_ninguna_anteriores',
      codigo: 3,
      titulo: 'Uso de "Todas las anteriores" o "Ninguna de las anteriores"',
      severidad: 'problema',
      queSeDetecto: `La opción ${opcionesProhibidas.join(', ')} recurre a una fórmula genérica de cierre ("todas" o "ninguna de las anteriores").`,
      porQueEsProblema:
        'Estas opciones permiten adivinar por descarte parcial (si el alumno identifica dos opciones válidas ya deduce la respuesta) y dificultan saber qué concepto domina realmente.',
      sugerencia:
        'Sustituye esa opción por un distractor concreto y verosímil, o replantea la pregunta para que exista una sola respuesta específica.',
    });
  }

  // REGLA 4: Respuesta correcta notablemente más larga que los distractores (> 2x promedio)
  const opcionCorrectaObj = opciones.find((o) => o.letra === reactivo.respuesta_correcta);
  const distractores = opciones.filter((o) => o.letra !== reactivo.respuesta_correcta);
  if (opcionCorrectaObj && distractores.length === 3) {
    const lenCorrecta = opcionCorrectaObj.texto.length;
    const promedioDistractores =
      distractores.reduce((sum, d) => sum + d.texto.length, 0) / distractores.length;
    if (promedioDistractores > 0 && lenCorrecta > promedioDistractores * 2) {
      hallazgos.push({
        reglaId: 'correcta_mas_larga',
        codigo: 4,
        titulo: 'Respuesta correcta demasiado larga',
        severidad: 'problema',
        queSeDetecto: `La opción correcta (${opcionCorrectaObj.letra}) tiene ${lenCorrecta} caracteres, más del doble del promedio de los distractores (${Math.round(promedioDistractores)} caracteres).`,
        porQueEsProblema:
          'Cuando el docente detalla y cuida mucho más la respuesta correcta que los distractores, el estudiante suele elegir la opción más extensa sin conocer el tema.',
        sugerencia:
          'Recorta explicaciones innecesarias en la opción correcta o desarrolla los distractores para que las cuatro opciones tengan una extensión parecida.',
      });
    }
  }

  // REGLA 5: Pista por repetición de palabra clave del enunciado solo en la correcta
  if (opcionCorrectaObj && distractores.length === 3) {
    const keywordsEnunciado = extractKeywords(pregunta);
    const pistasEncontradas: string[] = [];
    for (const kw of keywordsEnunciado) {
      const enCorrecta = textContainsKeyword(opcionCorrectaObj.texto, kw);
      if (enCorrecta) {
        const enAlgunDistractor = distractores.some((d) => textContainsKeyword(d.texto, kw));
        if (!enAlgunDistractor) {
          pistasEncontradas.push(kw);
        }
      }
    }
    if (pistasEncontradas.length > 0) {
      const palabras = pistasEncontradas.slice(0, 3).map((w) => `"${w}"`).join(', ');
      hallazgos.push({
        reglaId: 'pista_repeticion',
        codigo: 5,
        titulo: 'Pista por repetición de palabra clave',
        severidad: 'problema',
        queSeDetecto: `La palabra clave ${palabras} aparece en el enunciado y se repite únicamente en la respuesta correcta (${opcionCorrectaObj.letra}), pero en ningún distractor.`,
        porQueEsProblema:
          'Repetir un término distintivo de la pregunta solo en la opción correcta funciona como una pista involuntaria que delata la respuesta por asociación visual.',
        sugerencia:
          'Elimina la repetición usando un sinónimo o redacción equivalente en la respuesta correcta, o incluye el mismo término de forma natural en los distractores.',
      });
    }
  }

  // REGLA 6: Distractor implausible (vacío, absurdamente corto o sin sentido)
  const distractoresImplausibles: Array<{ letra: LetraOpcion; motivo: string }> = [];
  for (const op of opciones) {
    const otras = opciones.filter((o) => o.letra !== op.letra);
    const avgOtras = otras.reduce((s, o) => s + o.texto.length, 0) / Math.max(1, otras.length);
    const normOp = normalizeText(op.texto);

    if (!op.texto) {
      distractoresImplausibles.push({ letra: op.letra, motivo: 'está vacía' });
    } else if (NONSENSE_WORDS.has(normOp) && avgOtras >= 15) {
      distractoresImplausibles.push({
        letra: op.letra,
        motivo: `contiene un texto poco serio o ajeno al contexto ("${op.texto}")`,
      });
    } else if (op.texto.length <= 12 && avgOtras >= 22 && op.texto.length < avgOtras * 0.3) {
      distractoresImplausibles.push({
        letra: op.letra,
        motivo: `es demasiado breve ("${op.texto}", ${op.texto.length} caracteres frente a un promedio de ${Math.round(avgOtras)})`,
      });
    }
  }
  if (distractoresImplausibles.length > 0) {
    const detalle = distractoresImplausibles
      .map((d) => `La opción ${d.letra} ${d.motivo}`)
      .join('; ');
    hallazgos.push({
      reglaId: 'distractor_implausible',
      codigo: 6,
      titulo: 'Distractor implausible o vacío',
      severidad: 'problema',
      queSeDetecto: `${detalle}.`,
      porQueEsProblema:
        'Un distractor obviamente falso o incompleto se descarta de inmediato y reduce el reactivo a menos opciones reales, elevando el acierto por azar.',
      sugerencia:
        'Reemplázalo por una alternativa creíble basada en errores frecuentes de los alumnos y con una estructura similar al resto de las opciones.',
    });
  }

  // REGLA 7: Opciones duplicadas o casi idénticas entre sí
  const paresDuplicados: string[] = [];
  for (let i = 0; i < opciones.length; i++) {
    for (let j = i + 1; j < opciones.length; j++) {
      const a = opciones[i];
      const b = opciones[j];
      if (!a.texto || !b.texto) continue;
      const na = normalizeText(a.texto);
      const nb = normalizeText(b.texto);
      if (na === nb || (na.length >= 8 && nb.length >= 8 && stringSimilarity(a.texto, b.texto) >= 0.85)) {
        paresDuplicados.push(`${a.letra} y ${b.letra}`);
      }
    }
  }
  if (paresDuplicados.length > 0) {
    hallazgos.push({
      reglaId: 'opciones_duplicadas',
      codigo: 7,
      titulo: 'Opciones duplicadas o casi idénticas',
      severidad: 'problema',
      queSeDetecto: `Las opciones ${paresDuplicados.join(', ')} tienen el mismo texto o una redacción prácticamente idéntica.`,
      porQueEsProblema:
        'Tener dos opciones iguales o equivalentes invalida el reactivo: si ambas son correctas confunden al alumno, y si son distractores se elimina una alternativa válida.',
      sugerencia:
        'Modifica una de las opciones repetidas para plantear un concepto distinto y claramente diferenciable.',
    });
  }

  // REGLA 9: Enunciado sin signo de interrogación o demasiado largo (> 40 palabras)
  const palabrasPregunta = getWordList(pregunta);
  const sinInterrogacion = !pregunta.includes('?');
  const demasiadoLargo = palabrasPregunta.length > 40;

  if (sinInterrogacion || demasiadoLargo) {
    const razones: string[] = [];
    if (sinInterrogacion) razones.push('no incluye signo de interrogación (?)');
    if (demasiadoLargo)
      razones.push(`tiene ${palabrasPregunta.length} palabras (se recomienda un máximo de 40)`);

    hallazgos.push({
      reglaId: 'formato_enunciado',
      codigo: 9,
      titulo: sinInterrogacion && demasiadoLargo
        ? 'Enunciado extenso y sin signo de interrogación'
        : demasiadoLargo
          ? 'Enunciado demasiado largo'
          : 'Enunciado sin signo de interrogación',
      severidad: 'observacion',
      queSeDetecto: `El enunciado ${razones.join(' y ')}.`,
      porQueEsProblema:
        'Las preguntas directas y concisas facilitan la lectura rápida y reducen errores de comprensión ajenos al contenido evaluado.',
      sugerencia: sinInterrogacion && demasiadoLargo
        ? 'Resume el enunciado a menos de 40 palabras y plantéalo como una pregunta clara con signos ¿...?'
        : demasiadoLargo
          ? 'Elimina rodeos o información que no sea indispensable para responder, buscando mantener el enunciado en 40 palabras o menos.'
          : 'Redacta el enunciado como una pregunta directa cerrada con signos de interrogación (¿...?).',
    });
  }

  // REGLA 10: Falta resultado de aprendizaje o nivel cognitivo
  const faltaRA = !(reactivo.resultado_aprendizaje || '').trim();
  const faltaNC = !(reactivo.nivel_cognitivo || '').trim();
  if (faltaRA || faltaNC) {
    const faltantes = [
      faltaRA ? 'el resultado de aprendizaje' : null,
      faltaNC ? 'el nivel cognitivo' : null,
    ].filter(Boolean);

    hallazgos.push({
      reglaId: 'falta_alineacion',
      codigo: 10,
      titulo: 'Falta información de alineación curricular',
      severidad: 'observacion',
      queSeDetecto: `No se especificó ${faltantes.join(' ni ')} para este reactivo.`,
      porQueEsProblema:
        'Sin estos datos no es posible comprobar que la pregunta realmente evalúa lo enseñado en clase ni el nivel de profundidad esperado.',
      sugerencia:
        'Captura el resultado de aprendizaje esperado y el nivel cognitivo (por ejemplo: Recordar, Comprender, Aplicar o Analizar) en el editor.',
    });
  }

  let semaforo: Semaforo = 'verde';
  if (hallazgos.some((h) => h.severidad === 'problema')) {
    semaforo = 'rojo';
  } else if (hallazgos.some((h) => h.severidad === 'observacion')) {
    semaforo = 'amarillo';
  }

  return {
    reactivoId: reactivo.id,
    orden: reactivo.orden,
    pregunta,
    respuestaCorrecta: reactivo.respuesta_correcta,
    semaforo,
    hallazgos,
  };
}

/**
 * Audita un banco completo incluyendo la Regla 8 (Desbalance de claves > 40%).
 */
export function auditBanco(reactivos: Reactivo[]): ResultadoAuditoriaBanco {
  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);
  const auditados = ordenados.map((r) => auditReactivo(r));

  let bienCount = 0;
  let observacionesCount = 0;
  let problemasCount = 0;

  const conteos: Record<LetraOpcion, number> = { A: 0, B: 0, C: 0, D: 0 };

  for (const item of auditados) {
    if (item.semaforo === 'verde') bienCount++;
    else if (item.semaforo === 'amarillo') observacionesCount++;
    else problemasCount++;

    if (item.respuestaCorrecta in conteos) {
      conteos[item.respuestaCorrecta]++;
    }
  }

  const total = auditados.length;
  const porcentajes: Record<LetraOpcion, number> = {
    A: total > 0 ? Math.round((conteos.A / total) * 100) : 0,
    B: total > 0 ? Math.round((conteos.B / total) * 100) : 0,
    C: total > 0 ? Math.round((conteos.C / total) * 100) : 0,
    D: total > 0 ? Math.round((conteos.D / total) * 100) : 0,
  };

  // REGLA 8: Desbalance de claves (> 40% en una sola letra)
  let desbalanceAlerta = false;
  let desbalanceLetra: LetraOpcion | null = null;
  let desbalancePorcentaje = 0;
  let desbalanceDetalle = '';
  let desbalanceSugerencia = '';

  if (total >= 3) {
    const letras: LetraOpcion[] = ['A', 'B', 'C', 'D'];
    for (const letra of letras) {
      const ratio = conteos[letra] / total;
      const pct = Math.round(ratio * 100);
      if (ratio > 0.4 && pct >= desbalancePorcentaje) {
        desbalanceAlerta = true;
        desbalanceLetra = letra;
        desbalancePorcentaje = pct;
      }
    }
  }

  if (desbalanceAlerta && desbalanceLetra) {
    desbalanceDetalle = `La letra ${desbalanceLetra} concentra el ${desbalancePorcentaje}% de las respuestas correctas (${conteos[desbalanceLetra]} de ${total} reactivos), superando el límite recomendado del 40%.`;
    desbalanceSugerencia =
      'Reordena las opciones de algunos reactivos para repartir las respuestas correctas de manera más equilibrada entre A, B, C y D (idealmente cerca del 25% cada una).';
  }

  return {
    totalReactivos: total,
    bienCount,
    observacionesCount,
    problemasCount,
    distribucion: {
      A: conteos.A,
      B: conteos.B,
      C: conteos.C,
      D: conteos.D,
      porcentajes,
    },
    desbalanceAlerta,
    desbalanceLetra,
    desbalancePorcentaje,
    desbalanceDetalle,
    desbalanceSugerencia,
    reactivos: auditados,
  };
}
