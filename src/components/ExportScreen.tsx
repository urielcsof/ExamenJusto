import React, { useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { APP_MEDIA } from '../assets/media';
import {
  exportBankToCsv,
  exportBankToXlsx,
  triggerBlobDownload,
} from '../engine/excelService';
import { Banco, LetraOpcion, Reactivo } from '../types';
import { SafeImage } from './SafeImage';

interface ExportScreenProps {
  banco: Banco | null;
  reactivos: Reactivo[];
  onExportDatabaseBackup: () => Promise<Uint8Array>;
  onImportDatabaseBackup: (
    bytes: Uint8Array
  ) => Promise<{ bancos: number; reactivos: number; auditorias: number; aplicaciones: number }>;
  onGoHome: () => void;
}

export const ExportScreen: React.FC<ExportScreenProps> = ({
  banco,
  reactivos,
  onExportDatabaseBackup,
  onImportDatabaseBackup,
  onGoHome,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [printMode, setPrintMode] = useState<'alumno' | 'docente'>('alumno');
  const [institucion, setInstitucion] = useState('');
  const [docente, setDocente] = useState('');
  const [pendingBackupBytes, setPendingBackupBytes] = useState<Uint8Array | null>(null);
  const [pendingBackupName, setPendingBackupName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'error'; mensaje: string } | null>(null);

  const ordenados = [...reactivos].sort((a, b) => a.orden - b.orden);

  const handlePrintPdf = async () => {
    if (window.examenJustoDesktop?.isElectron) {
      await window.examenJustoDesktop.printToPdf();
      return;
    }
    window.print();
  };

  const handleExportBackup = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const bytes = await onExportDatabaseBackup();
      const fecha = new Date().toISOString().slice(0, 10);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      triggerBlobDownload(blob, `ExamenJusto_respaldo_${fecha}.sqlite`);
      setFeedback({
        tipo: 'ok',
        mensaje: `Respaldo exportado correctamente (ExamenJusto_respaldo_${fecha}.sqlite). Puedes guardarlo en una memoria USB o restaurarlo en otra computadora.`,
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudo exportar el respaldo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectBackupFile = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);
    try {
      const buffer = await file.arrayBuffer();
      setPendingBackupBytes(new Uint8Array(buffer));
      setPendingBackupName(file.name);
    } catch {
      setFeedback({ tipo: 'error', mensaje: 'No se pudo leer el archivo seleccionado.' });
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingBackupBytes) return;
    setBusy(true);
    setFeedback(null);
    try {
      const summary = await onImportDatabaseBackup(pendingBackupBytes);
      setPendingBackupBytes(null);
      setPendingBackupName('');
      setFeedback({
        tipo: 'ok',
        mensaje: `Respaldo restaurado correctamente: ${summary.bancos} banco(s), ${summary.reactivos} reactivo(s), ${summary.auditorias} auditoría(s) y ${summary.aplicaciones} aplicación(es).`,
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje:
          err instanceof Error
            ? err.message
            : 'El archivo no es un respaldo válido de ExamenJusto.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado (oculto al imprimir) */}
      <div className="no-print">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Exportar y respaldo
        </h1>
        <p className="text-[14px] text-slate-600 mt-1">
          Descarga tu banco corregido en Excel o CSV, imprime o guarda el examen en PDF y resguarda toda tu base de datos local en un solo archivo.
        </p>
      </div>

      {feedback && (
        <div
          className={`no-print flex items-center justify-between gap-4 px-4 py-3 rounded-lg border text-[13px] ${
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

      {/* Dos bloques superiores: Exportar banco + Respaldo SQLite */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Exportar banco corregido */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-[16px] font-semibold text-slate-900">
              Exportar banco corregido
            </h2>
            {banco ? (
              <p className="text-[13px] text-slate-600">
                Banco activo: <strong className="text-slate-900">{banco.nombre}</strong> (
                {ordenados.length} reactivos). Se exporta con las mismas 8 columnas de importación.
              </p>
            ) : (
              <p className="text-[13px] text-slate-600">
                Selecciona o crea un banco de reactivos para exportarlo en Excel o CSV.
              </p>
            )}
          </div>

          {banco ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={ordenados.length === 0}
                onClick={() => exportBankToXlsx(banco.nombre, ordenados)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Exportar a Excel (.xlsx)
              </button>
              <button
                type="button"
                disabled={ordenados.length === 0}
                onClick={() => exportBankToCsv(banco.nombre, ordenados)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-medium hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Exportar a CSV (.csv)
              </button>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={onGoHome}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] cursor-pointer"
              >
                Ir a Inicio e importar
              </button>
            </div>
          )}
        </section>

        {/* Respaldo completo SQLite */}
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col sm:flex-row items-stretch">
          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#1E3A5F]" />
                <h2 className="text-[16px] font-semibold text-slate-900">
                  Respaldo completo de la base de datos
                </h2>
              </div>
              <p className="text-[13px] text-slate-600">
                Guarda todos tus bancos, auditorías, historial de correcciones y resultados en un solo archivo <span className="font-mono-tabular text-slate-800">.sqlite</span> para resguardo o cambio de computadora.
              </p>
            </div>

            <input
              ref={backupInputRef}
              type="file"
              accept=".sqlite,.db,.sqlite3"
              className="hidden"
              onChange={(e) => handleSelectBackupFile(e.target.files?.[0] ?? null)}
            />

            {pendingBackupBytes ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5 text-[13px]">
                <div className="font-medium text-amber-950">
                  ¿Restaurar "{pendingBackupName}"?
                </div>
                <p className="text-amber-900 text-[12px]">
                  Esta acción reemplazará los datos locales actuales con el contenido del archivo de respaldo. Si deseas conservar lo actual, exporta primero un respaldo.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirmRestoreBackup}
                    className="px-3.5 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-[12px] font-medium hover:bg-[#162D4C] disabled:opacity-50 cursor-pointer"
                  >
                    Confirmar restauración
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingBackupBytes(null);
                      setPendingBackupName('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-[12px] font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Exportar respaldo completo
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-medium hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Importar respaldo (.sqlite)
                </button>
              </div>
            )}
          </div>

          <div className="hidden xl:block w-44 shrink-0 bg-slate-100 border-l border-slate-100">
            <SafeImage
              src={APP_MEDIA.thumbRespaldo}
              alt="Cuadernillo de examen junto a unidad local de respaldo"
              fallbackTitle="Respaldo local"
              className="w-full h-full object-cover"
            />
          </div>
        </section>
      </div>

      {/* Vista imprimible del examen (para imprimir o guardar en PDF) */}
      {banco && ordenados.length > 0 && (
        <section className="space-y-4">
          <div className="no-print bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">
                  Vista imprimible y guardado en PDF
                </h2>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  Alterna entre la versión limpia para alumnos y la versión con clave para docente antes de imprimir o guardar en PDF.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPrintMode('alumno')}
                    className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      printMode === 'alumno'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Examen para alumno (sin clave)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintMode('docente')}
                    className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      printMode === 'docente'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Versión con clave de respuestas
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir / Guardar en PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-[12px] font-medium text-slate-700 mb-1">
                  Institución o escuela (opcional para el encabezado)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Escuela Preparatoria Oficial No. 12"
                  value={institucion}
                  onChange={(e) => setInstitucion(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-700 mb-1">
                  Docente (opcional para el encabezado)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Mtra. Laura Méndez"
                  value={docente}
                  onChange={(e) => setDocente(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>
            </div>
          </div>

          {/* Hoja imprimible real */}
          <div className="print-only-container bg-white rounded-xl border border-slate-200 p-8 md:p-10 max-w-4xl mx-auto text-slate-900">
            {/* Encabezado de examen */}
            <div className="border-b-2 border-slate-800 pb-4 mb-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  {institucion.trim() && (
                    <div className="text-[13px] font-semibold text-slate-600 mb-0.5">
                      {institucion}
                    </div>
                  )}
                  <h3 className="text-xl font-bold text-slate-950">{banco.nombre}</h3>
                  <div className="text-[13px] text-slate-700 mt-0.5">
                    Materia: <strong>{banco.materia}</strong>
                    {docente.trim() ? ` · Docente: ${docente}` : ''}
                  </div>
                </div>
                <div className="text-right text-[12px] font-semibold text-slate-700 shrink-0">
                  {printMode === 'docente' ? 'CLAVE DE RESPUESTAS (DOCENTE)' : 'EXAMEN DE OPCIÓN MÚLTIPLE'}
                </div>
              </div>

              {printMode === 'alumno' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 text-[13px] text-slate-800">
                  <div className="sm:col-span-2 border-b border-slate-400 pb-1">
                    Nombre del alumno:
                  </div>
                  <div className="border-b border-slate-400 pb-1">Grupo y fecha:</div>
                </div>
              )}
            </div>

            {printMode === 'alumno' && (
              <p className="text-[13px] text-slate-700 mb-6">
                <strong>Instrucciones:</strong> Lee con atención cada pregunta y selecciona únicamente una respuesta correcta entre las opciones A, B, C o D.
              </p>
            )}

            {/* Preguntas */}
            <ol className="space-y-6">
              {ordenados.map((r) => {
                const opciones: Array<{ letra: LetraOpcion; texto: string }> = [
                  { letra: 'A', texto: r.opcion_a },
                  { letra: 'B', texto: r.opcion_b },
                  { letra: 'C', texto: r.opcion_c },
                  { letra: 'D', texto: r.opcion_d },
                ];
                return (
                  <li key={r.id} className="print-break-avoid">
                    <div className="flex items-start gap-2.5 text-[14px] font-medium text-slate-950 leading-snug">
                      <span className="font-mono-tabular font-bold shrink-0">{r.orden}.</span>
                      <span>{r.pregunta}</span>
                    </div>
                    <div className="mt-2.5 pl-6 space-y-1.5 text-[13px]">
                      {opciones.map((op) => {
                        const isKey =
                          printMode === 'docente' && r.respuesta_correcta === op.letra;
                        return (
                          <div
                            key={op.letra}
                            className={`flex items-start gap-2 px-2 py-1 rounded ${
                              isKey ? 'bg-emerald-50 font-semibold text-emerald-950' : 'text-slate-800'
                            }`}
                          >
                            <span className="font-mono-tabular font-semibold shrink-0">
                              {op.letra})
                            </span>
                            <span className="flex-1">{op.texto}</span>
                            {isKey && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                Respuesta correcta
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Tabla rápida de claves al final en versión docente */}
            {printMode === 'docente' && (
              <div className="print-break-avoid mt-8 pt-5 border-t border-slate-300">
                <div className="text-[13px] font-bold text-slate-900 mb-3">
                  Tabla rápida de respuestas correctas
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 text-center text-[12px]">
                  {ordenados.map((r) => (
                    <div
                      key={r.id}
                      className="border border-slate-300 rounded px-2 py-1.5 font-mono-tabular"
                    >
                      <div className="text-slate-500 text-[11px]">#{r.orden}</div>
                      <div className="font-bold text-slate-900">{r.respuesta_correcta}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
