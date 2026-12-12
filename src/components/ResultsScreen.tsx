import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { APP_MEDIA } from '../assets/media';
import {
  downloadStudentResponsesTemplateXlsx,
  parseStudentResponsesFile,
} from '../engine/excelService';
import { generateSampleStudentResponses } from '../engine/resultsEngine';
import {
  AnalisisReactivoResultado,
  AplicacionExamen,
  Banco,
  LetraOpcion,
  Reactivo,
  RespuestaAlumno,
} from '../types';
import { formatFechaCortaMx, formatFechaHoraMx } from '../utils/formatters';
import { SafeImage } from './SafeImage';

interface ResultsScreenProps {
  banco: Banco | null;
  reactivos: Reactivo[];
  aplicacionesBanco: AplicacionExamen[];
  onSaveAplicacion: (
    grupo: string,
    fechaAplicacion: string,
    respuestas: RespuestaAlumno[]
  ) => Promise<AplicacionExamen>;
  onGoHome: () => void;
}

type SortKey = 'orden' | 'porcentajeAciertos' | 'indiceDiscriminacion' | 'semaforo';

const SEMAFORO_WEIGHT = { rojo: 0, amarillo: 1, verde: 2 };

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  banco,
  reactivos,
  aplicacionesBanco,
  onSaveAplicacion,
  onGoHome,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [grupo, setGrupo] = useState('');
  const [fechaAplicacion, setFechaAplicacion] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [parsedAlumnos, setParsedAlumnos] = useState<RespuestaAlumno[]>([]);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'error'; mensaje: string } | null>(null);

  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [expandedOrden, setExpandedOrden] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('orden');
  const [sortAsc, setSortAsc] = useState(true);

  const activeApp = useMemo(() => {
    if (aplicacionesBanco.length === 0) return null;
    if (selectedAppId) {
      const found = aplicacionesBanco.find((a) => a.id === selectedAppId);
      if (found) return found;
    }
    return aplicacionesBanco[0];
  }, [aplicacionesBanco, selectedAppId]);

  const sortedAnalisis = useMemo(() => {
    if (!activeApp) return [];
    const list = [...activeApp.analisis];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'orden') cmp = a.orden - b.orden;
      else if (sortKey === 'porcentajeAciertos')
        cmp = a.porcentajeAciertos - b.porcentajeAciertos;
      else if (sortKey === 'indiceDiscriminacion')
        cmp = a.indiceDiscriminacion - b.indiceDiscriminacion;
      else if (sortKey === 'semaforo')
        cmp = SEMAFORO_WEIGHT[a.semaforo] - SEMAFORO_WEIGHT[b.semaforo];
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [activeApp, sortKey, sortAsc]);

  if (!banco) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-7 p-8 flex flex-col justify-center space-y-3">
          <h1 className="text-[19px] font-semibold text-slate-900">
            Selecciona un banco para analizar resultados
          </h1>
          <p className="text-[14px] text-slate-600 leading-relaxed">
            Primero elige o crea un banco de reactivos en la pantalla de inicio para evaluar el desempeño de tus alumnos.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] cursor-pointer"
            >
              Ir a Inicio e importar
            </button>
          </div>
        </div>
        <div className="md:col-span-5 bg-slate-100 min-h-[200px]">
          <SafeImage
            src={APP_MEDIA.thumbResultados}
            alt="Gráficas de análisis de resultados académicos"
            fallbackTitle="Análisis de resultados"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'orden' || key === 'semaforo');
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);
    try {
      const alumnos = await parseStudentResponsesFile(file, reactivos.length);
      setParsedAlumnos(alumnos);
      setFileName(file.name);
      if (!grupo.trim()) {
        setGrupo(file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
      }
    } catch (err) {
      setParsedAlumnos([]);
      setFileName('');
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudo leer el archivo de respuestas.',
      });
    }
  };

  const handleConfirmImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAlumnos.length === 0) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Selecciona primero un archivo Excel o CSV con las respuestas de los alumnos.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await onSaveAplicacion(
        grupo.trim() || 'Grupo aplicado',
        fechaAplicacion,
        parsedAlumnos
      );
      setSelectedAppId(saved.id);
      setShowImport(false);
      setParsedAlumnos([]);
      setFileName('');
      setGrupo('');
      setFeedback({
        tipo: 'ok',
        mensaje: `Se analizaron y guardaron los resultados de ${saved.total_alumnos} alumnos para "${saved.grupo}".`,
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudieron guardar los resultados.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateSample = async () => {
    if (reactivos.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const variante = aplicacionesBanco.length === 0 ? 'primera' : 'segunda';
      const sample = generateSampleStudentResponses(reactivos, variante);
      const saved = await onSaveAplicacion(
        sample.grupo,
        sample.fecha,
        sample.respuestas
      );
      setSelectedAppId(saved.id);
      const rev = saved.analisis.find((a) => a.semaforo === 'rojo');
      if (rev) setExpandedOrden(rev.orden);
      setFeedback({
        tipo: 'ok',
        mensaje: `Se generaron respuestas simuladas de 30 alumnos (${saved.grupo}). ${
          rev
            ? `El reactivo #${rev.orden} quedó marcado en rojo porque discrimina al revés.`
            : 'Puedes comparar esta aplicación con otra en la pantalla de Registros.'
        }`,
      });
    } finally {
      setBusy(false);
    }
  };

  const rojosCount = activeApp
    ? activeApp.analisis.filter((a) => a.semaforo === 'rojo').length
    : 0;
  const amarillosCount = activeApp
    ? activeApp.analisis.filter((a) => a.semaforo === 'amarillo').length
    : 0;
  const verdesCount = activeApp
    ? activeApp.analisis.filter((a) => a.semaforo === 'verde').length
    : 0;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] text-slate-500">
            {banco.materia} · {reactivos.length} reactivos en el banco
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight mt-0.5 truncate">
            Resultados después de aplicar: {banco.nombre}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setShowImport(!showImport);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Importar respuestas (Excel / CSV)
          </button>

          <button
            type="button"
            disabled={reactivos.length === 0}
            onClick={() =>
              downloadStudentResponsesTemplateXlsx(banco.nombre, reactivos.length)
            }
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Plantilla de respuestas
          </button>

          <button
            type="button"
            disabled={busy || reactivos.length === 0}
            onClick={handleGenerateSample}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#EFF4FA] border border-[#C6D6E8] text-[#1E3A5F] text-[13px] font-medium hover:bg-[#E2ECF7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Probar con resultados de ejemplo
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-4 px-4 py-3 rounded-lg border text-[13px] ${
            feedback.tipo === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedback.mensaje}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Panel de importación de respuestas */}
      {showImport && (
        <section className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900">
                Registrar nueva aplicación de examen
              </h2>
              <p className="text-[13px] text-slate-600 mt-1">
                Sube un archivo Excel o CSV con una fila por alumno y una columna por cada reactivo (R1 a R{reactivos.length}) indicando la letra que respondió (A, B, C o D).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleConfirmImport} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Grupo o sección
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. 3°A Turno Matutino"
                  value={grupo}
                  onChange={(e) => setGrupo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Fecha de aplicación
                </label>
                <input
                  type="date"
                  required
                  value={fechaAplicacion}
                  onChange={(e) => setFechaAplicacion(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-slate-300 rounded-lg p-5 text-center bg-slate-50/70 hover:bg-slate-50 hover:border-[#1E3A5F] transition-colors cursor-pointer"
              >
                <div className="text-[14px] font-medium text-slate-900">
                  {fileName
                    ? `Archivo listo: ${fileName} (${parsedAlumnos.length} alumnos leídos)`
                    : 'Haz clic para seleccionar el archivo Excel (.xlsx) o CSV de respuestas'}
                </div>
                <p className="text-[12px] text-slate-500 mt-1">
                  Puedes descargar la plantilla con las columnas exactas usando el botón "Plantilla de respuestas".
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || parsedAlumnos.length === 0}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 cursor-pointer"
              >
                Analizar y guardar aplicación
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Contenido de resultados */}
      {!activeApp ? (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 flex flex-col justify-center space-y-3">
            <h2 className="text-[18px] font-semibold text-slate-900">
              Todavía no hay aplicaciones registradas para este examen
            </h2>
            <p className="text-[14px] text-slate-600 leading-relaxed">
              Importa las respuestas de tus alumnos desde Excel o CSV para conocer qué tan difícil resultó cada pregunta y si algún reactivo está fallando o tiene una clave equivocada.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={busy || reactivos.length === 0}
                onClick={handleGenerateSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Probar con resultados de ejemplo (30 alumnos)
              </button>
              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-medium hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Importar respuestas
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 bg-slate-100 min-h-[210px]">
            <SafeImage
              src={APP_MEDIA.thumbResultados}
              alt="Reportes impresos de dificultad y discriminación de reactivos"
              fallbackTitle="Análisis de resultados"
              className="w-full h-full object-cover"
            />
          </div>
        </section>
      ) : (
        <>
          {/* Selector de aplicación registrada */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="app-select"
                className="text-[13px] font-medium text-slate-700 whitespace-nowrap"
              >
                Aplicación consultada:
              </label>
              <select
                id="app-select"
                value={activeApp.id}
                onChange={(e) => setSelectedAppId(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-[13px] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              >
                {aplicacionesBanco.map((ap) => (
                  <option key={ap.id} value={ap.id}>
                    {ap.grupo} — {formatFechaCortaMx(ap.fecha_aplicacion)} ({ap.total_alumnos} alumnos)
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[12px] text-slate-500 tabular-nums">
              Registrada el {formatFechaHoraMx(activeApp.creado_en)}
            </div>
          </div>

          {/* Resumen numérico de la aplicación */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              <div className="pr-4 py-1">
                <div className="text-[12px] text-slate-500">Alumnos evaluados</div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {activeApp.total_alumnos}
                </div>
              </div>
              <div className="lg:px-4 py-1">
                <div className="text-[12px] text-slate-500">Promedio general</div>
                <div className="text-2xl font-bold text-[#1E3A5F] tabular-nums mt-1">
                  {activeApp.promedio_general}%
                </div>
              </div>
              <div className="lg:px-4 py-1 pt-3 lg:pt-1">
                <div className="text-[12px] text-emerald-700 font-medium">Adecuados</div>
                <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                  {verdesCount}
                </div>
              </div>
              <div className="lg:px-4 py-1 pt-3 lg:pt-1">
                <div className="text-[12px] text-amber-700 font-medium">Por revisar</div>
                <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
                  {amarillosCount}
                </div>
              </div>
              <div className="lg:pl-4 py-1 pt-3 lg:pt-1">
                <div className="text-[12px] text-red-700 font-medium">
                  Discriminan al revés
                </div>
                <div className="text-2xl font-bold text-red-700 tabular-nums mt-1">
                  {rojosCount}
                </div>
              </div>
            </div>
          </div>

          {/* Guía breve en lenguaje claro */}
          <div className="text-[13px] text-slate-600 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1">
            <span>
              <strong className="text-slate-800">Dificultad:</strong> porcentaje de alumnos que acertaron el reactivo.
            </span>
            <span>
              <strong className="text-slate-800">Discriminación:</strong> diferencia entre el tercio con mejor calificación y el tercio con menor calificación. Si es negativa, aciertan más los alumnos con bajo puntaje.
            </span>
          </div>

          {/* Tabla ordenable de desempeño por reactivo */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-20">
                      <button
                        type="button"
                        onClick={() => toggleSort('orden')}
                        className="inline-flex items-center gap-1 hover:text-[#1E3A5F] cursor-pointer"
                      >
                        Reactivo
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold">Pregunta</th>
                    <th className="py-3 px-4 font-semibold w-36 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('porcentajeAciertos')}
                        className="inline-flex items-center gap-1 hover:text-[#1E3A5F] cursor-pointer"
                      >
                        Dificultad (% aciertos)
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold w-36 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('indiceDiscriminacion')}
                        className="inline-flex items-center gap-1 hover:text-[#1E3A5F] cursor-pointer"
                      >
                        Discriminación
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold w-48">
                      <button
                        type="button"
                        onClick={() => toggleSort('semaforo')}
                        className="inline-flex items-center gap-1 hover:text-[#1E3A5F] cursor-pointer"
                      >
                        Diagnóstico
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedAnalisis.map((row) => (
                    <React.Fragment key={row.orden}>
                      <tr
                        onClick={() =>
                          setExpandedOrden(expandedOrden === row.orden ? null : row.orden)
                        }
                        className={`cursor-pointer transition-colors ${
                          row.semaforo === 'rojo'
                            ? 'bg-red-50/45 hover:bg-red-50/80'
                            : row.semaforo === 'amarillo'
                              ? 'bg-amber-50/35 hover:bg-amber-50/70'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono-tabular font-semibold text-slate-700">
                          #{row.orden}
                        </td>
                        <td className="py-3.5 px-4 text-slate-900 max-w-md">
                          <div className="line-clamp-2 leading-snug">{row.pregunta}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-800">
                          {row.porcentajeAciertos}%
                          <span className="block text-[11px] text-slate-500">
                            {row.aciertos}/{row.totalRespuestas} alumnos
                          </span>
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-mono-tabular font-semibold ${
                            row.indiceDiscriminacion < 0
                              ? 'text-red-700'
                              : row.indiceDiscriminacion < 0.15
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {row.indiceDiscriminacion > 0
                            ? `+${row.indiceDiscriminacion.toFixed(2)}`
                            : row.indiceDiscriminacion.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4">
                          <DiagnosticoInline row={row} />
                        </td>
                      </tr>

                      {expandedOrden === row.orden && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={5} className="px-5 py-4 border-t border-slate-200/80">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                              <div className="lg:col-span-7 space-y-2 text-[13px]">
                                <div className="font-semibold text-slate-900">
                                  Interpretación del reactivo #{row.orden}
                                </div>
                                <p className="text-slate-700 leading-relaxed">
                                  {row.explicacionClara}
                                </p>
                                <p className="text-slate-800">
                                  <strong className="font-medium text-[#1E3A5F]">
                                    Recomendación:
                                  </strong>{' '}
                                  {row.recomendacion}
                                </p>
                                <div className="pt-1 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-slate-600 tabular-nums">
                                  <span>
                                    Aciertos del tercio con mejor calificación:{' '}
                                    <strong className="text-slate-900">
                                      {row.aciertosTercioAlto}%
                                    </strong>
                                  </span>
                                  <span>
                                    Aciertos del tercio con menor calificación:{' '}
                                    <strong className="text-slate-900">
                                      {row.aciertosTercioBajo}%
                                    </strong>
                                  </span>
                                </div>
                              </div>

                              <div className="lg:col-span-5 space-y-2">
                                <div className="text-[12px] font-semibold text-slate-700">
                                  Qué opción eligieron los alumnos (Clave: {row.respuestaCorrecta})
                                </div>
                                <div className="space-y-1.5">
                                  {(['A', 'B', 'C', 'D'] as LetraOpcion[]).map((letra) => {
                                    const n = row.conteoOpciones[letra];
                                    const pct =
                                      row.totalRespuestas > 0
                                        ? Math.round((n / row.totalRespuestas) * 100)
                                        : 0;
                                    const esClave = letra === row.respuestaCorrecta;
                                    return (
                                      <div key={letra} className="flex items-center gap-2.5 text-[12px]">
                                        <span
                                          className={`w-6 font-mono-tabular font-semibold ${
                                            esClave ? 'text-emerald-700' : 'text-slate-600'
                                          }`}
                                        >
                                          {letra}
                                        </span>
                                        <div className="flex-1 h-4 bg-slate-200/80 rounded overflow-hidden">
                                          <div
                                            style={{ width: `${pct}%` }}
                                            className={`h-full rounded ${
                                              esClave ? 'bg-emerald-600' : 'bg-slate-400'
                                            }`}
                                          />
                                        </div>
                                        <span className="w-16 text-right font-mono-tabular text-slate-600">
                                          {n} ({pct}%)
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

function DiagnosticoInline({ row }: { row: AnalisisReactivoResultado }) {
  if (row.semaforo === 'rojo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-red-700 whitespace-nowrap">
        <AlertCircle className="w-4 h-4 shrink-0" />
        {row.etiquetaEstado}
      </span>
    );
  }
  if (row.semaforo === 'amarillo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        {row.etiquetaEstado}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-4 h-4 shrink-0" />
      {row.etiquetaEstado}
    </span>
  );
}
