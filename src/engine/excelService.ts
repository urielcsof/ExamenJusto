import * as XLSX from 'xlsx';
import { LetraOpcion, Reactivo, ReactivoInput, RespuestaAlumno } from '../types';
import { TEMPLATE_EXAMPLE_ROWS } from './sampleData';

export const EXPECTED_HEADERS = [
  'Pregunta',
  'Opción A',
  'Opción B',
  'Opción C',
  'Opción D',
  'Respuesta correcta',
  'Resultado de aprendizaje',
  'Nivel cognitivo',
] as const;

function normalizeHeader(h: string): string {
  return String(h || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function mapRowToReactivo(raw: Record<string, unknown>): ReactivoInput | null {
  const byNorm: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    byNorm[normalizeHeader(k)] = String(v ?? '').trim();
  }

  const pregunta =
    byNorm['pregunta'] || byNorm['enunciado'] || byNorm['reactivo'] || '';
  const opcion_a = byNorm['opciona'] || byNorm['a'] || byNorm['incisoa'] || '';
  const opcion_b = byNorm['opcionb'] || byNorm['b'] || byNorm['incisob'] || '';
  const opcion_c = byNorm['opcionc'] || byNorm['c'] || byNorm['incisoc'] || '';
  const opcion_d = byNorm['opciond'] || byNorm['d'] || byNorm['incisod'] || '';
  const respRaw = (
    byNorm['respuestacorrecta'] ||
    byNorm['correcta'] ||
    byNorm['clave'] ||
    byNorm['respuesta'] ||
    ''
  )
    .toUpperCase()
    .replace(/[^ABCD]/g, '');

  const resultado_aprendizaje =
    byNorm['resultadodeaprendizaje'] ||
    byNorm['resultadoaprendizaje'] ||
    byNorm['aprendizajeesperado'] ||
    byNorm['objetivo'] ||
    '';
  const nivel_cognitivo =
    byNorm['nivelcognitivo'] || byNorm['taxonomia'] || byNorm['nivel'] || '';

  if (!pregunta && !opcion_a && !opcion_b && !opcion_c && !opcion_d) {
    return null;
  }

  const respuesta_correcta: LetraOpcion =
    respRaw === 'A' || respRaw === 'B' || respRaw === 'C' || respRaw === 'D'
      ? respRaw
      : 'A';

  return {
    pregunta,
    opcion_a,
    opcion_b,
    opcion_c,
    opcion_d,
    respuesta_correcta,
    resultado_aprendizaje,
    nivel_cognitivo,
  };
}

export async function parseBankFile(file: File): Promise<{
  reactivos: ReactivoInput[];
  advertencias: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('El archivo no contiene ninguna hoja con datos.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rows.length === 0) {
    throw new Error('El archivo está vacío. Verifica que tenga encabezados y al menos un reactivo.');
  }

  const reactivos: ReactivoInput[] = [];
  const advertencias: string[] = [];

  rows.forEach((row, index) => {
    const mapped = mapRowToReactivo(row);
    if (!mapped) return;
    if (!mapped.pregunta) {
      advertencias.push(`Fila ${index + 2}: falta el texto de la pregunta.`);
      return;
    }
    const rawResp = String(
      row['Respuesta correcta'] ??
        row['respuesta correcta'] ??
        row['Clave'] ??
        row['Correcta'] ??
        ''
    )
      .trim()
      .toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(rawResp)) {
      advertencias.push(
        `Fila ${index + 2}: la respuesta correcta ("${rawResp || 'vacía'}") no era A, B, C ni D; se asignó A temporalmente para que puedas revisarla.`
      );
    }
    reactivos.push(mapped);
  });

  if (reactivos.length === 0) {
    throw new Error(
      'No se encontraron reactivos válidos. Asegúrate de usar las columnas: Pregunta, Opción A, Opción B, Opción C, Opción D, Respuesta correcta, Resultado de aprendizaje y Nivel cognitivo.'
    );
  }

  return { reactivos, advertencias };
}

export function downloadBankTemplateXlsx(): void {
  const data = TEMPLATE_EXAMPLE_ROWS.map((r) => ({
    Pregunta: r.pregunta,
    'Opción A': r.opcion_a,
    'Opción B': r.opcion_b,
    'Opción C': r.opcion_c,
    'Opción D': r.opcion_d,
    'Respuesta correcta': r.respuesta_correcta,
    'Resultado de aprendizaje': r.resultado_aprendizaje,
    'Nivel cognitivo': r.nivel_cognitivo,
  }));

  const ws = XLSX.utils.json_to_sheet(data, { header: [...EXPECTED_HEADERS] });
  ws['!cols'] = [
    { wch: 52 },
    { wch: 30 },
    { wch: 30 },
    { wch: 30 },
    { wch: 30 },
    { wch: 20 },
    { wch: 42 },
    { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Reactivos');
  XLSX.writeFile(wb, 'Plantilla_ExamenJusto.xlsx');
}

function sanitizeFilename(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'Banco_ExamenJusto'
  );
}

export function exportBankToXlsx(bancoNombre: string, reactivos: Reactivo[]): void {
  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);
  const data = ordenados.map((r) => ({
    Pregunta: r.pregunta,
    'Opción A': r.opcion_a,
    'Opción B': r.opcion_b,
    'Opción C': r.opcion_c,
    'Opción D': r.opcion_d,
    'Respuesta correcta': r.respuesta_correcta,
    'Resultado de aprendizaje': r.resultado_aprendizaje,
    'Nivel cognitivo': r.nivel_cognitivo,
  }));

  const ws = XLSX.utils.json_to_sheet(data, { header: [...EXPECTED_HEADERS] });
  ws['!cols'] = [
    { wch: 55 },
    { wch: 34 },
    { wch: 34 },
    { wch: 34 },
    { wch: 34 },
    { wch: 20 },
    { wch: 44 },
    { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Banco corregido');
  XLSX.writeFile(wb, `${sanitizeFilename(bancoNombre)}_corregido.xlsx`);
}

function escapeCsvCell(value: string): string {
  const text = String(value ?? '');
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportBankToCsv(bancoNombre: string, reactivos: Reactivo[]): void {
  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);
  const lines = [EXPECTED_HEADERS.map((h) => escapeCsvCell(h)).join(',')];

  for (const r of ordenados) {
    lines.push(
      [
        r.pregunta,
        r.opcion_a,
        r.opcion_b,
        r.opcion_c,
        r.opcion_d,
        r.respuesta_correcta,
        r.resultado_aprendizaje,
        r.nivel_cognitivo,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  // UTF-8 BOM para que Excel en Windows muestre acentos y ñ correctamente
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, `${sanitizeFilename(bancoNombre)}_corregido.csv`);
}

export function downloadStudentResponsesTemplateXlsx(
  bancoNombre: string,
  totalReactivos: number
): void {
  const headers = ['Alumno', ...Array.from({ length: totalReactivos }, (_, i) => `R${i + 1}`)];
  const ejemplo1: Record<string, string> = { Alumno: 'Alumno 1' };
  const ejemplo2: Record<string, string> = { Alumno: 'Alumno 2' };
  const letras: LetraOpcion[] = ['A', 'B', 'C', 'D'];
  for (let i = 1; i <= totalReactivos; i++) {
    ejemplo1[`R${i}`] = letras[(i - 1) % 4];
    ejemplo2[`R${i}`] = letras[i % 4];
  }

  const ws = XLSX.utils.json_to_sheet([ejemplo1, ejemplo2], { header: headers });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Respuestas');
  XLSX.writeFile(wb, `Plantilla_Respuestas_${sanitizeFilename(bancoNombre)}.xlsx`);
}

export async function parseStudentResponsesFile(
  file: File,
  totalReactivos: number
): Promise<RespuestaAlumno[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('El archivo no contiene hojas de cálculo.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  if (matrix.length < 2) {
    throw new Error('El archivo debe incluir una fila de encabezados y al menos una fila de alumno.');
  }

  const headerRow = (matrix[0] || []).map((c) => String(c ?? '').trim());
  const firstHeaderNorm = normalizeHeader(headerRow[0] || '');
  const hasStudentCol =
    firstHeaderNorm.includes('alumno') ||
    firstHeaderNorm.includes('estudiante') ||
    firstHeaderNorm.includes('nombre') ||
    firstHeaderNorm.includes('matricula') ||
    firstHeaderNorm.includes('id') ||
    firstHeaderNorm === '';

  const startCol = hasStudentCol ? 1 : 0;

  // Mapear columnas a número de reactivo (1..N)
  const colToOrden: Array<{ colIdx: number; orden: number }> = [];
  for (let c = startCol; c < headerRow.length; c++) {
    const h = headerRow[c];
    const numMatch = h.match(/\d+/);
    const orden = numMatch ? parseInt(numMatch[0], 10) : c - startCol + 1;
    if (orden >= 1 && orden <= totalReactivos) {
      colToOrden.push({ colIdx: c, orden });
    }
  }

  if (colToOrden.length === 0) {
    for (let i = 0; i < totalReactivos; i++) {
      colToOrden.push({ colIdx: startCol + i, orden: i + 1 });
    }
  }

  const alumnos: RespuestaAlumno[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const hasAnyValue = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasAnyValue) continue;

    const nombre = hasStudentCol
      ? String(row[0] ?? '').trim() || `Alumno ${alumnos.length + 1}`
      : `Alumno ${alumnos.length + 1}`;

    const respuestas: Record<number, string> = {};
    for (const mapping of colToOrden) {
      const rawVal = String(row[mapping.colIdx] ?? '')
        .trim()
        .toUpperCase()
        .replace(/[^ABCD]/g, '');
      respuestas[mapping.orden] = rawVal.slice(0, 1);
    }

    alumnos.push({ alumno: nombre, respuestas });
  }

  if (alumnos.length === 0) {
    throw new Error('No se encontraron filas con respuestas de alumnos.');
  }

  return alumnos;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
