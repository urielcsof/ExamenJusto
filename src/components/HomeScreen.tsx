import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { APP_MEDIA } from '../assets/media';
import {
  downloadBankTemplateXlsx,
  parseBankFile,
} from '../engine/excelService';
import { Banco, LetraOpcion, ReactivoInput, ScreenId } from '../types';
import { formatFechaHoraMx } from '../utils/formatters';
import { SafeImage } from './SafeImage';

interface HomeScreenProps {
  bancos: Banco[];
  selectedBancoId: number | null;
  onSelectBancoAndAudit: (bancoId: number) => void;
  onSelectBancoAndResults: (bancoId: number) => void;
  onNavigateScreen: (screen: ScreenId) => void;
  onCreateBankFromImport: (
    nombre: string,
    materia: string,
    reactivos: ReactivoInput[],
    origen: string
  ) => Promise<void>;
  onLoadSampleBank: () => Promise<void>;
  onAddManualReactivo: (
    targetBancoId: number | 'nuevo',
    nuevoNombre: string,
    nuevaMateria: string,
    reactivo: ReactivoInput
  ) => Promise<void>;
  onDeleteBanco: (bancoId: number) => Promise<void>;
}

const NIVELES_COGNITIVOS = [
  'Recordar',
  'Comprender',
  'Aplicar',
  'Analizar',
  'Evaluar',
  'Crear',
];

const EMPTY_REACTIVO: ReactivoInput = {
  pregunta: '',
  opcion_a: '',
  opcion_b: '',
  opcion_c: '',
  opcion_d: '',
  respuesta_correcta: 'A',
  resultado_aprendizaje: '',
  nivel_cognitivo: 'Comprender',
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  bancos,
  selectedBancoId,
  onSelectBancoAndAudit,
  onSelectBancoAndResults,
  onNavigateScreen,
  onCreateBankFromImport,
  onLoadSampleBank,
  onAddManualReactivo,
  onDeleteBanco,
}) => {
  const [activePanel, setActivePanel] = useState<'none' | 'importar' | 'manual'>('none');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'error'; mensaje: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Estado de importación Excel/CSV
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importNombre, setImportNombre] = useState('');
  const [importMateria, setImportMateria] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [parsedReactivos, setParsedReactivos] = useState<ReactivoInput[]>([]);
  const [parseAdvertencias, setParseAdvertencias] = useState<string[]>([]);

  // Estado de captura manual
  const [manualDestino, setManualDestino] = useState<string>(
    selectedBancoId ? String(selectedBancoId) : 'nuevo'
  );
  const [manualBancoNombre, setManualBancoNombre] = useState('');
  const [manualBancoMateria, setManualBancoMateria] = useState('');
  const [manualForm, setManualForm] = useState<ReactivoInput>(EMPTY_REACTIVO);

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);
    setParseAdvertencias([]);
    try {
      const { reactivos, advertencias } = await parseBankFile(file);
      setParsedReactivos(reactivos);
      setParseAdvertencias(advertencias);
      setImportFileName(file.name);
      if (!importNombre.trim()) {
        setImportNombre(file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
      }
    } catch (err) {
      setParsedReactivos([]);
      setImportFileName('');
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudo leer el archivo.',
      });
    }
  };

  const handleConfirmImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedReactivos.length === 0) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Primero selecciona un archivo Excel o CSV con reactivos válidos.',
      });
      return;
    }
    if (!importNombre.trim() || !importMateria.trim()) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Escribe el nombre del banco y la materia antes de guardar.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await onCreateBankFromImport(
        importNombre.trim(),
        importMateria.trim(),
        parsedReactivos,
        `importado desde ${importFileName}`
      );
      setImportNombre('');
      setImportMateria('');
      setImportFileName('');
      setParsedReactivos([]);
      setParseAdvertencias([]);
      setActivePanel('none');
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'Error al guardar el banco.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!manualForm.pregunta.trim()) {
      setFeedback({ tipo: 'error', mensaje: 'Escribe la pregunta del reactivo.' });
      return;
    }
    if (
      !manualForm.opcion_a.trim() ||
      !manualForm.opcion_b.trim() ||
      !manualForm.opcion_c.trim() ||
      !manualForm.opcion_d.trim()
    ) {
      setFeedback({ tipo: 'error', mensaje: 'Completa las cuatro opciones (A, B, C y D).' });
      return;
    }
    const isNuevo = manualDestino === 'nuevo' || bancos.length === 0;
    if (isNuevo && (!manualBancoNombre.trim() || !manualBancoMateria.trim())) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Para crear un banco nuevo, indica el nombre del banco y la materia.',
      });
      return;
    }

    setBusy(true);
    try {
      await onAddManualReactivo(
        isNuevo ? 'nuevo' : Number(manualDestino),
        manualBancoNombre.trim(),
        manualBancoMateria.trim(),
        manualForm
      );
      setManualForm(EMPTY_REACTIVO);
      setManualBancoNombre('');
      setManualBancoMateria('');
      setFeedback({
        tipo: 'ok',
        mensaje: 'El reactivo se guardó correctamente en la base de datos local.',
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudo guardar el reactivo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSampleClick = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onLoadSampleBank();
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err instanceof Error ? err.message : 'No se pudo cargar el banco de ejemplo.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado y barra de acciones principales */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Bancos de reactivos
          </h1>
          <p className="text-[14px] text-slate-600 mt-1">
            Importa tus exámenes desde Excel o CSV, agrega reactivos manualmente o prueba con un banco de ejemplo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setActivePanel(activePanel === 'importar' ? 'none' : 'importar');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Importar Excel o CSV
          </button>

          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setManualDestino(
                selectedBancoId && bancos.some((b) => b.id === selectedBancoId)
                  ? String(selectedBancoId)
                  : bancos[0]
                    ? String(bancos[0].id)
                    : 'nuevo'
              );
              setActivePanel(activePanel === 'manual' ? 'none' : 'manual');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Agregar reactivo manualmente
          </button>

          <button
            type="button"
            onClick={() => downloadBankTemplateXlsx()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar plantilla
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleSampleClick}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#EFF4FA] border border-[#C6D6E8] text-[#1E3A5F] text-[13px] font-medium hover:bg-[#E2ECF7] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Probar con datos de ejemplo
          </button>
        </div>
      </div>

      {/* Mensaje de estado */}
      {feedback && (
        <div
          role="status"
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
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Panel desplegable: Importar desde Excel o CSV */}
      {activePanel === 'importar' && (
        <section className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-[17px] font-semibold text-slate-900">
                Crear banco nuevo desde Excel (.xlsx) o CSV
              </h2>
              <p className="text-[13px] text-slate-600 mt-1">
                Columnas esperadas: Pregunta, Opción A, Opción B, Opción C, Opción D, Respuesta correcta (A, B, C o D), Resultado de aprendizaje y Nivel cognitivo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Cerrar panel de importación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleConfirmImport} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Nombre del banco o examen
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Primer Parcial de Historia de México"
                  value={importNombre}
                  onChange={(e) => setImportNombre(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Materia
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Historia de México II"
                  value={importMateria}
                  onChange={(e) => setImportMateria(e.target.value)}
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
                onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-slate-300 rounded-lg p-6 text-center bg-slate-50/70 hover:bg-slate-50 hover:border-[#1E3A5F] transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-7 h-7 text-[#1E3A5F] mx-auto mb-2" />
                <div className="text-[14px] font-medium text-slate-900">
                  {importFileName
                    ? `Archivo cargado: ${importFileName} (${parsedReactivos.length} reactivos detectados)`
                    : 'Haz clic para elegir tu archivo Excel (.xlsx) o CSV'}
                </div>
                <p className="text-[12px] text-slate-500 mt-1">
                  ¿No tienes el formato? Usa el botón "Descargar plantilla" arriba para obtener un Excel con 2 ejemplos listos.
                </p>
              </div>
            </div>

            {parseAdvertencias.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-[13px] text-amber-900 space-y-1">
                <div className="font-semibold">Avisos al leer el archivo:</div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {parseAdvertencias.slice(0, 5).map((adv, idx) => (
                    <li key={idx}>{adv}</li>
                  ))}
                </ul>
              </div>
            )}

            {parsedReactivos.length > 0 && (
              <div className="space-y-2">
                <div className="text-[13px] font-medium text-slate-700">
                  Vista previa ({parsedReactivos.length} reactivos listos para importar)
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3 font-medium w-10">#</th>
                        <th className="py-2 px-3 font-medium">Pregunta</th>
                        <th className="py-2 px-3 font-medium w-20 text-center">Clave</th>
                        <th className="py-2 px-3 font-medium w-32">Nivel</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedReactivos.slice(0, 5).map((r, i) => (
                        <tr key={i}>
                          <td className="py-2 px-3 tabular-nums text-slate-500">{i + 1}</td>
                          <td className="py-2 px-3 text-slate-800 max-w-md truncate">
                            {r.pregunta}
                          </td>
                          <td className="py-2 px-3 text-center font-mono-tabular font-semibold text-[#1E3A5F]">
                            {r.respuesta_correcta}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            {r.nivel_cognitivo || 'Sin especificar'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedReactivos.length > 5 && (
                  <p className="text-[12px] text-slate-500">
                    Mostrando los primeros 5 de {parsedReactivos.length} reactivos.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || parsedReactivos.length === 0}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 cursor-pointer"
              >
                Guardar banco y auditar ahora
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Panel desplegable: Agregar reactivo manualmente */}
      {activePanel === 'manual' && (
        <section className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-[17px] font-semibold text-slate-900">
                Agregar reactivo manualmente
              </h2>
              <p className="text-[13px] text-slate-600 mt-1">
                Agrega una pregunta nueva a un banco existente o crea un banco nuevo desde cero.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Cerrar formulario manual"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleManualSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Destino
                </label>
                <select
                  value={manualDestino}
                  onChange={(e) => setManualDestino(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                >
                  <option value="nuevo">+ Crear banco nuevo</option>
                  {bancos.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      Agregar a: {b.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {(manualDestino === 'nuevo' || bancos.length === 0) && (
                <>
                  <div>
                    <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                      Nombre del nuevo banco
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Diagnóstico de Matemáticas"
                      value={manualBancoNombre}
                      onChange={(e) => setManualBancoNombre(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                      Materia
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Matemáticas III"
                      value={manualBancoMateria}
                      onChange={(e) => setManualBancoMateria(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                    />
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                Pregunta o enunciado
              </label>
              <textarea
                rows={2}
                required
                placeholder="¿Cuál es la pregunta que responderá el alumno?"
                value={manualForm.pregunta}
                onChange={(e) => setManualForm({ ...manualForm, pregunta: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(['A', 'B', 'C', 'D'] as LetraOpcion[]).map((letra) => {
                const key = `opcion_${letra.toLowerCase()}` as
                  | 'opcion_a'
                  | 'opcion_b'
                  | 'opcion_c'
                  | 'opcion_d';
                return (
                  <div key={letra}>
                    <label className="block text-[13px] font-medium text-slate-700 mb-1">
                      Opción {letra}
                    </label>
                    <input
                      type="text"
                      required
                      value={manualForm[key]}
                      onChange={(e) => setManualForm({ ...manualForm, [key]: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Respuesta correcta
                </label>
                <select
                  value={manualForm.respuesta_correcta}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      respuesta_correcta: e.target.value as LetraOpcion,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                >
                  <option value="A">Opción A</option>
                  <option value="B">Opción B</option>
                  <option value="C">Opción C</option>
                  <option value="D">Opción D</option>
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Nivel cognitivo
                </label>
                <select
                  value={manualForm.nivel_cognitivo}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, nivel_cognitivo: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                >
                  <option value="">Sin especificar</option>
                  {NIVELES_COGNITIVOS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Resultado de aprendizaje
                </label>
                <input
                  type="text"
                  placeholder="Ej. Identifica las partes de la célula"
                  value={manualForm.resultado_aprendizaje}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, resultado_aprendizaje: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 cursor-pointer"
              >
                Guardar reactivo
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Lista de bancos guardados */}
      {bancos.length === 0 ? (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 lg:p-9 flex flex-col justify-center space-y-4">
            <h2 className="text-[20px] font-semibold text-slate-900 leading-snug">
              Audita tus exámenes de opción múltiple antes y después de aplicarlos
            </h2>
            <p className="text-[14px] text-slate-600 leading-relaxed">
              Aún no tienes bancos guardados en este equipo. Carga el banco de ejemplo con 10 reactivos para probar las reglas de auditoría, o importa tu examen desde Excel o CSV. Todo permanece en tu computadora sin conexión a internet.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={handleSampleClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Probar con datos de ejemplo
              </button>
              <button
                type="button"
                onClick={() => setActivePanel('importar')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Importar Excel o CSV
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 bg-slate-100 min-h-[220px]">
            <SafeImage
              src={APP_MEDIA.bannerInicio}
              alt="Escritorio docente organizado con hojas de examen y carpeta azul marino"
              fallbackTitle="ExamenJusto"
              className="w-full h-full object-cover"
            />
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Bancos guardados en este equipo ({bancos.length})
            </h2>
            <span className="text-[12px] text-slate-500">
              Ordenados por actividad reciente
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {bancos.map((banco) => {
              const isSelected = banco.id === selectedBancoId;
              const resumen = banco.ultimo_resumen;
              const confirming = confirmDeleteId === banco.id;

              return (
                <div
                  key={banco.id}
                  className={`px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    isSelected ? 'bg-[#F3F7FC]' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectBancoAndAudit(banco.id)}
                        className="text-[15px] font-semibold text-slate-900 hover:text-[#1E3A5F] text-left truncate cursor-pointer"
                      >
                        {banco.nombre}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600">
                      <span className="font-medium text-slate-700">{banco.materia}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="tabular-nums">
                        {banco.total_reactivos ?? 0}{' '}
                        {banco.total_reactivos === 1 ? 'reactivo' : 'reactivos'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        Última auditoría:{' '}
                        <span className="tabular-nums text-slate-700">
                          {banco.ultima_auditoria_en
                            ? formatFechaHoraMx(banco.ultima_auditoria_en)
                            : 'Pendiente'}
                        </span>
                      </span>
                    </div>

                    {resumen && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] pt-0.5 tabular-nums">
                        <span className="text-emerald-700 font-medium">
                          {resumen.bien} bien
                        </span>
                        <span aria-hidden="true" className="text-slate-300">/</span>
                        <span className="text-amber-700 font-medium">
                          {resumen.observaciones} con observaciones
                        </span>
                        <span aria-hidden="true" className="text-slate-300">/</span>
                        <span className="text-red-700 font-medium">
                          {resumen.problemas} con problemas graves
                        </span>
                        {resumen.desbalance && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-red-700 font-medium">
                              Desbalance de claves
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {confirming ? (
                      <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 text-[12px]">
                        <span className="text-red-800 font-medium">¿Eliminar banco?</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteBanco(banco.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-red-700 text-white font-medium hover:bg-red-800 cursor-pointer"
                        >
                          Sí, eliminar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded text-slate-700 hover:bg-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelectBancoAndAudit(banco.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Auditar
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectBancoAndResults(banco.id)}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Resultados
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(banco.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Eliminar banco"
                          aria-label={`Eliminar ${banco.nombre}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Miniaturas de flujo de trabajo (acceso directo a los 3 pasos) */}
      <section className="space-y-3 pt-2">
        <h2 className="text-[15px] font-semibold text-slate-800">
          Flujo de revisión en ExamenJusto
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01. Antes de aplicar',
              title: 'Auditoría de calidad',
              desc: 'Detecta dobles negaciones, pistas involuntarias, distractores débiles y desbalance de claves.',
              img: APP_MEDIA.thumbAuditoria,
              alt: 'Lupa de revisión sobre hoja de reactivos de opción múltiple',
              screen: 'auditoria' as ScreenId,
            },
            {
              step: '02. Después de aplicar',
              title: 'Análisis de resultados',
              desc: 'Importa respuestas del grupo para revisar dificultad, discriminación y posibles claves erróneas.',
              img: APP_MEDIA.thumbResultados,
              alt: 'Gráficas estadísticas de desempeño académico impresas sobre escritorio',
              screen: 'resultados' as ScreenId,
            },
            {
              step: '03. Entrega y resguardo',
              title: 'PDF, Excel y respaldo local',
              desc: 'Imprime el examen limpio o con clave docente y respalda tu base de datos SQLite en un archivo.',
              img: APP_MEDIA.thumbRespaldo,
              alt: 'Cuadernillo de examen impreso junto a unidad local de respaldo',
              screen: 'exportar' as ScreenId,
            },
          ].map((card) => (
            <button
              key={card.screen}
              type="button"
              onClick={() => onNavigateScreen(card.screen)}
              className="group text-left bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-[#1E3A5F]/45 transition-colors flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                <SafeImage
                  src={card.img}
                  alt={card.alt}
                  fallbackTitle={card.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-4 space-y-1 flex-1">
                <div className="text-[12px] font-medium text-[#1E3A5F]">
                  {card.step}
                </div>
                <div className="text-[15px] font-semibold text-slate-900">
                  {card.title}
                </div>
                <p className="text-[13px] text-slate-600 leading-snug">
                  {card.desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
