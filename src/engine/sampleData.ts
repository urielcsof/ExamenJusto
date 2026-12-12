import { ReactivoInput } from '../types';

export const SAMPLE_BANK_META = {
  nombre: 'Examen Parcial 1 — Ciencias Naturales (Ejemplo)',
  materia: 'Ciencias Naturales y Biología',
};

/**
 * 10 reactivos precargados de ejemplo:
 * - Reactivo 1: Doble negación (Rojo) -> B
 * - Reactivo 2: "Todas las anteriores" (Rojo) -> D
 * - Reactivo 3: Respuesta correcta mucho más larga (Rojo) -> B
 * - Reactivo 4: Distractor absurdo/implausible (Rojo) -> B
 * - Reactivo 5: Dos opciones duplicadas (Rojo) -> B
 * - Reactivo 6: Pista por repetición de palabra clave (Rojo) -> B
 * - Reactivos 7 a 10: 4 reactivos bien construidos (Verde) -> B, A, C, B
 * Distribución de claves: A=1 (10%), B=7 (70% -> dispara alerta de desbalance >40%), C=1 (10%), D=1 (10%).
 */
export const SAMPLE_REACTIVOS: ReactivoInput[] = [
  {
    pregunta:
      '¿Cuál de las siguientes afirmaciones NO es incorrecta respecto al proceso de fotosíntesis?',
    opcion_a: 'Ocurre exclusivamente durante la noche en las raíces subterráneas.',
    opcion_b: 'Transforma la energía luminosa en energía química dentro de los cloroplastos.',
    opcion_c: 'Produce dióxido de carbono como único producto final del ciclo.',
    opcion_d: 'Requiere ausencia total de agua para iniciar la fase luminosa.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Explica el proceso de fotosíntesis y su función en los organismos autótrofos.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta:
      '¿Qué elementos influyen en la velocidad de evaporación del agua en un recipiente abierto?',
    opcion_a: 'La temperatura ambiente alrededor del líquido.',
    opcion_b: 'El área de la superficie expuesta al aire.',
    opcion_c: 'La intensidad de las corrientes de viento.',
    opcion_d: 'Todas las anteriores.',
    respuesta_correcta: 'D',
    resultado_aprendizaje: 'Identifica factores físicos que modifican los cambios de estado del agua.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta:
      '¿Por qué la capa de ozono resulta indispensable para los organismos terrestres?',
    opcion_a: 'Mantiene el hielo polar estable.',
    opcion_b:
      'Filtra gran parte de la radiación ultravioleta proveniente del Sol, evitando daños graves en el ADN celular y reduciendo riesgos severos para los seres vivos.',
    opcion_c: 'Genera vientos en los océanos.',
    opcion_d: 'Regula las mareas cada mes.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Reconoce la importancia protectora de la atmósfera para la vida en la Tierra.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta:
      '¿Qué órgano del cuerpo humano bombea la sangre hacia todo el aparato circulatorio?',
    opcion_a: 'El pulmón derecho ubicado en la cavidad torácica.',
    opcion_b: 'El corazón mediante contracciones rítmicas continuas.',
    opcion_c: 'El hígado situado debajo del diafragma abdominal.',
    opcion_d: 'Pan.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Identifica los órganos principales del aparato circulatorio y su función.',
    nivel_cognitivo: 'Recordar',
  },
  {
    pregunta:
      '¿Cómo se denomina la transición física cuando un sólido pasa a gas sin fundirse?',
    opcion_a: 'Condensación térmica del vapor ambiental.',
    opcion_b: 'Sublimación progresiva al absorber energía calorífica.',
    opcion_c: 'Solidificación rápida por descenso de temperatura.',
    opcion_d: 'Condensación térmica del vapor ambiental.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Clasifica los cambios de estado de agregación de la materia.',
    nivel_cognitivo: 'Recordar',
  },
  {
    pregunta:
      '¿Cuál es el papel de las mitocondrias dentro de la célula eucariota?',
    opcion_a: 'Almacenan agua y sales minerales en grandes compartimentos.',
    opcion_b: 'Las mitocondrias generan energía útil mediante respiración aerobia.',
    opcion_c: 'Controlan el paso selectivo de sustancias por la membrana.',
    opcion_d: 'Fabrican proteínas estructurales a partir del código genético.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Relaciona los organelos celulares con las funciones vitales de la célula.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta:
      '¿Qué instrumento meteorológico se emplea para medir la presión atmosférica en una región?',
    opcion_a: 'El termómetro clínico de columna graduada.',
    opcion_b: 'El barómetro de mercurio o aneroide.',
    opcion_c: 'El anemómetro de copas giratorias.',
    opcion_d: 'El pluviómetro de cilindro colector.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Reconoce los instrumentos utilizados en la medición de variables climáticas.',
    nivel_cognitivo: 'Recordar',
  },
  {
    pregunta:
      '¿Qué tipo de enlace químico se forma cuando dos átomos comparten pares de electrones?',
    opcion_a: 'Enlace covalente entre elementos de electronegatividad similar.',
    opcion_b: 'Enlace iónico por transferencia completa de cargas opuestas.',
    opcion_c: 'Enlace metálico mediante una nube móvil de cargas libres.',
    opcion_d: 'Puente de hidrógeno por atracción electrostática débil.',
    respuesta_correcta: 'A',
    resultado_aprendizaje: 'Distingue los principales tipos de enlace químico a partir de su formación.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta:
      '¿Cuál de las siguientes estructuras protege y da rigidez externa a las células vegetales?',
    opcion_a: 'El aparato de Golgi encargado del empaquetamiento vesicular.',
    opcion_b: 'El retículo endoplásmico rugoso cubierto de ribosomas.',
    opcion_c: 'La pared de celulosa situada fuera de la membrana.',
    opcion_d: 'El lisosoma encargado de digerir desechos internos.',
    respuesta_correcta: 'C',
    resultado_aprendizaje: 'Diferencia las estructuras exclusivas de la célula vegetal frente a la animal.',
    nivel_cognitivo: 'Recordar',
  },
  {
    pregunta:
      '¿En qué capa de la atmósfera ocurren la mayoría de los fenómenos meteorológicos cotidianos?',
    opcion_a: 'En la estratosfera situada por encima de las nubes altas.',
    opcion_b: 'En la troposfera que mantiene contacto directo con el suelo.',
    opcion_c: 'En la mesosfera donde se desintegran los meteoritos pequeños.',
    opcion_d: 'En la termosfera caracterizada por temperaturas muy elevadas.',
    respuesta_correcta: 'B',
    resultado_aprendizaje: 'Ubica las capas de la atmósfera terrestre y sus fenómenos característicos.',
    nivel_cognitivo: 'Recordar',
  },
];

export const TEMPLATE_EXAMPLE_ROWS: ReactivoInput[] = [
  {
    pregunta: '¿Qué magnitud física expresa la rapidez con la que se realiza un trabajo mecánico?',
    opcion_a: 'La potencia medida en watts.',
    opcion_b: 'La masa medida en kilogramos.',
    opcion_c: 'La distancia medida en metros.',
    opcion_d: 'La densidad medida en gramos por litro.',
    respuesta_correcta: 'A',
    resultado_aprendizaje: 'Diferencia las magnitudes físicas fundamentales y derivadas en la mecánica.',
    nivel_cognitivo: 'Comprender',
  },
  {
    pregunta: '¿Qué documento jurídico promulgado en 1917 estableció las garantías sociales en México?',
    opcion_a: 'El Plan de Iguala.',
    opcion_b: 'Las Leyes de Reforma.',
    opcion_c: 'La Constitución Política de los Estados Unidos Mexicanos.',
    opcion_d: 'Los Sentimientos de la Nación.',
    respuesta_correcta: 'C',
    resultado_aprendizaje: 'Identifica los acontecimientos históricos que dieron origen al marco constitucional actual.',
    nivel_cognitivo: 'Recordar',
  },
];
