import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  AplicacionExamen,
  AuditoriaRegistro,
  Banco,
  CorreccionRegistro,
  MovimientoRegistro,
  ReactivoInput,
} from '../types';
import { formatFechaCortaMx, formatFechaHoraMx } from '../utils/formatters';

interface HistoryScreenProps {
  bancos: Banco[];
  auditorias: AuditoriaRegistro[];
  correcciones: CorreccionRegistro[];
  aplicaciones: AplicacionExamen[];
  movimientos: MovimientoRegistro[];
}

type HistoryTab = 'movimientos' | 'auditorias' | 'correcciones' | 'comparar';

const TIPO_LABEL: Record<string, string> = {
  banco_creado: 'Banco creado',
  banco_eliminado: 'Banco eliminado',
  reactivo_agregado: 'Reactivo agregado',
  auditoria_ejecutada: 'Auditoría',
  reactivo_corregido: 'Corrección',
  aplicacion_registrada: 'Resultados',
  respaldo_exportado: 'Respaldo exportado',
  respaldo_importado: 'Respaldo restaurado',
};

function renderChangedFields(antes: ReactivoInput, despues: ReactivoInput) {
  const fields: Array<{ label: string; before: string; after: string }> = [
    { label: 'Pregunta', before: antes.pregunta, after: despues.pregunta },
    { label: 'Opción A', before: antes.opcion_a, after: despues.opcion_a },
    { label: 'Opción B', before: antes.opcion_b, after: despues.opcion_b },
    { label: 'Opción C', before: antes.opcion_c, after: despues.opcion_c },
    { label: 'Opción D', before: antes.opcion_d, after: despues.opcion_d },
    {
      label: 'Respuesta correcta',
      before: antes.respuesta_correcta,
      after: despues.respuesta_correcta,
    },
    {
      label: 'Resultado de aprendizaje',
      before: antes.resultado_aprendizaje || '(Vacío)',
      after: despues.resultado_aprendizaje || '(Vacío)',
    },
    {
      label: 'Nivel cognitivo',
      before: antes.nivel_cognitivo || '(Vacío)',
      after: despues.nivel_cognitivo || '(Vacío)',
    },
  ];

  const changed = fields.filter((f) => f.before !== f.after);
  return changed.length > 0 ? changed : fields.slice(0, 1);
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  bancos,
  auditorias,
  correcciones,
  aplicaciones,
  movimientos,
}) => {
  const [tab, setTab] = useState<HistoryTab>('movimientos');
  const [filtroBancoId, setFiltroBancoId] = useState<string>('todos');
  const [expandedAuditoriaId, setExpandedAuditoriaId] = useState<number | null>(null);

  // Estado del comparador de dos aplicaciones del mismo examen
  const bancosConAplicaciones = useMemo(() => {
    const counts = new Map<number, number>();
    aplicaciones.forEach((a) => {
      counts.set(a.banco_id, (counts.get(a.banco_id) || 0) + 1);
    });
    return bancos.filter((b) => (counts.get(b.id) || 0) >= 1);
  }, [bancos, aplicaciones]);

  const [compareBancoId, setCompareBancoId] = useState<number | null>(() => {
    const firstWithTwo = bancos.find(
      (b) => aplicaciones.filter((a) => a.banco_id === b.id).length >= 2
    );
    return firstWithTwo?.id ?? bancosConAplicaciones[0]?.id ?? null;
  });

  const appsDelBancoComparado = useMemo(() => {
    const targetId = compareBancoId ?? bancosConAplicaciones[0]?.id ?? null;
    if (!targetId) return [];
    return aplicaciones.filter((a) => a.banco_id === targetId);
  }, [aplicaciones, compareBancoId, bancosConAplicaciones]);

  const [appAId, setAppAId] = useState<number | null>(null);
  const [appBId, setAppBId] = useState<number | null>(null);

  const selectedAppA = useMemo(() => {
    if (appsDelBancoComparado.length === 0) return null;
    return (
      appsDelBancoComparado.find((a) => a.id === appAId) ??
      appsDelBancoComparado[appsDelBancoComparado.length - 1] ??
      null
    );
  }, [appsDelBancoComparado, appAId]);

  const selectedAppB = useMemo(() => {
    if (appsDelBancoComparado.length < 2) return null;
    const found = appsDelBancoComparado.find((a) => a.id === appBId);
    if (found && found.id !== selectedAppA?.id) return found;
    return appsDelBancoComparado.find((a) => a.id !== selectedAppA?.id) ?? null;
  }, [appsDelBancoComparado, appBId, selectedAppA]);

  const filteredMovimientos = useMemo(() => {
    if (filtroBancoId === 'todos') return movimientos;
    const id = Number(filtroBancoId);
    return movimientos.filter((m) => m.banco_id === id);
  }, [movimientos, filtroBancoId]);

  const filteredAuditorias = useMemo(() => {
    if (filtroBancoId === 'todos') return auditorias;
    const id = Number(filtroBancoId);
    return auditorias.filter((a) => a.banco_id === id);
  }, [auditorias, filtroBancoId]);

  const filteredCorrecciones = useMemo(() => {
    if (filtroBancoId === 'todos') return correcciones;
    const id = Number(filtroBancoId);
    return correcciones.filter((c) => c.banco_id === id);
  }, [correcciones, filtroBancoId]);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Registros e historial
          </h1>
          <p className="text-[14px] text-slate-600 mt-1">
            Consulta cada movimiento guardado con fecha y hora, revisa correcciones anteriores y compara dos aplicaciones del mismo examen.
          </p>
        </div>

        {tab !== 'comparar' && bancos.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="history-bank-filter"
              className="text-[13px] text-slate-600 whitespace-nowrap"
            >
              Filtrar banco:
            </label>
            <select
              id="history-bank-filter"
              value={filtroBancoId}
              onChange={(e) => setFiltroBancoId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            >
              <option value="todos">Todos los bancos</option>
              {bancos.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Navegación por pestañas segmentadas */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(
          [
            { id: 'movimientos', label: `Bitácora (${movimientos.length})` },
            { id: 'auditorias', label: `Auditorías (${auditorias.length})` },
            { id: 'correcciones', label: `Correcciones (${correcciones.length})` },
            { id: 'comparar', label: `Aplicaciones y comparador (${aplicaciones.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BITÁCORA GENERAL */}
      {tab === 'movimientos' && (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {filteredMovimientos.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-slate-500">
              Todavía no hay movimientos registrados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-44">Fecha y hora</th>
                    <th className="py-3 px-4 font-semibold w-36">Movimiento</th>
                    <th className="py-3 px-4 font-semibold w-56">Banco</th>
                    <th className="py-3 px-4 font-semibold">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredMovimientos.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-tabular text-[12px] text-slate-600 whitespace-nowrap">
                        {formatFechaHoraMx(m.fecha_hora)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1E3A5F] whitespace-nowrap">
                        {TIPO_LABEL[m.tipo] || m.tipo}
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">
                        {m.banco_nombre || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{m.descripcion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: HISTORIAL DE AUDITORÍAS */}
      {tab === 'auditorias' && (
        <section className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
          {filteredAuditorias.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-slate-500">
              No hay auditorías registradas todavía.
            </div>
          ) : (
            filteredAuditorias.map((aud) => {
              const isOpen = expandedAuditoriaId === aud.id;
              return (
                <div key={aud.id}>
                  <div
                    onClick={() => setExpandedAuditoriaId(isOpen ? null : aud.id)}
                    className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="text-[14px] font-semibold text-slate-900">
                        {aud.banco_nombre}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-600 tabular-nums">
                        <span className="font-mono-tabular text-slate-500">
                          {formatFechaHoraMx(aud.fecha_hora)}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span>{aud.total_reactivos} reactivos</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-emerald-700 font-medium">
                          {aud.bien_count} bien
                        </span>
                        <span aria-hidden="true" className="text-slate-300">/</span>
                        <span className="text-amber-700 font-medium">
                          {aud.observaciones_count} observaciones
                        </span>
                        <span aria-hidden="true" className="text-slate-300">/</span>
                        <span className="text-red-700 font-medium">
                          {aud.problemas_count} problemas graves
                        </span>
                        {aud.desbalance_alerta && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-red-700 font-semibold">
                              Desbalance de claves
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1E3A5F] self-start md:self-center cursor-pointer"
                    >
                      {isOpen ? 'Ocultar hallazgos' : 'Ver detalle'}
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-3 bg-[#F8FAFC] border-t border-slate-200/80 space-y-3 text-[13px]">
                      {aud.desbalance_alerta && (
                        <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-red-800">
                          <strong>Desbalance de claves:</strong> {aud.desbalance_detalle}
                        </div>
                      )}
                      <div className="divide-y divide-slate-200 bg-white rounded-lg border border-slate-200">
                        {aud.hallazgos.map((item) => (
                          <div
                            key={`${aud.id}-${item.orden}`}
                            className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-mono-tabular font-semibold text-slate-500 mr-2">
                                #{item.orden}
                              </span>
                              <span className="text-slate-800">{item.pregunta}</span>
                              {item.hallazgos.length > 0 && (
                                <div className="text-[12px] text-slate-600 mt-0.5 pl-7">
                                  {item.hallazgos.map((h) => h.titulo).join(' · ')}
                                </div>
                              )}
                            </div>
                            <span
                              className={`text-[12px] font-semibold shrink-0 ${
                                item.semaforo === 'rojo'
                                  ? 'text-red-700'
                                  : item.semaforo === 'amarillo'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {item.semaforo === 'rojo'
                                ? 'Problema grave'
                                : item.semaforo === 'amarillo'
                                  ? 'Observación'
                                  : 'Bien'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {/* TAB 3: HISTORIAL DE CORRECCIONES (ANTES VS DESPUÉS) */}
      {tab === 'correcciones' && (
        <section className="space-y-4">
          {filteredCorrecciones.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-[14px] text-slate-500">
              Aún no se han registrado correcciones. Cuando edites un reactivo en la pantalla de Auditoría, aquí aparecerá exactamente qué decía antes y qué dice después.
            </div>
          ) : (
            filteredCorrecciones.map((corr) => {
              const diffs = renderChangedFields(corr.antes, corr.despues);
              return (
                <article
                  key={corr.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div>
                      <div className="text-[14px] font-semibold text-slate-900">
                        {corr.banco_nombre} · Reactivo #{corr.reactivo_orden}
                      </div>
                      <div className="text-[13px] text-slate-600 mt-0.5">
                        {corr.resumen_cambio}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-[12px] text-slate-500">
                      {formatFechaHoraMx(corr.fecha_hora)}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {diffs.map((d) => (
                      <div
                        key={d.label}
                        className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13px]"
                      >
                        <div className="rounded-lg border border-red-200/80 bg-red-50/40 p-3">
                          <div className="text-[11px] font-semibold text-red-800 mb-1">
                            Antes — {d.label}
                          </div>
                          <p className="text-slate-800 leading-snug">{d.before}</p>
                        </div>
                        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3">
                          <div className="text-[11px] font-semibold text-emerald-800 mb-1">
                            Después — {d.label}
                          </div>
                          <p className="text-slate-900 leading-snug">{d.after}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 4: APLICACIONES Y COMPARADOR */}
      {tab === 'comparar' && (
        <div className="space-y-6">
          {/* Listado de aplicaciones */}
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-[15px] font-semibold text-slate-900">
                Aplicaciones registradas ({aplicaciones.length})
              </h2>
            </div>

            {aplicaciones.length === 0 ? (
              <div className="p-10 text-center text-[14px] text-slate-500">
                No hay aplicaciones de examen registradas todavía. Ve a la pantalla "Resultados" para importar respuestas o cargar resultados de ejemplo.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Banco</th>
                      <th className="py-2.5 px-4 font-semibold">Grupo</th>
                      <th className="py-2.5 px-4 font-semibold">Fecha de aplicación</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Alumnos</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Promedio</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Reactivos en rojo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {aplicaciones.map((ap) => {
                      const rojos = ap.analisis.filter((x) => x.semaforo === 'rojo').length;
                      return (
                        <tr key={ap.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {ap.banco_nombre}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{ap.grupo}</td>
                          <td className="py-3 px-4 font-mono-tabular text-slate-600">
                            {formatFechaCortaMx(ap.fecha_aplicacion)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">
                            {ap.total_alumnos}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#1E3A5F]">
                            {ap.promedio_general}%
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono-tabular font-semibold ${
                              rojos > 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {rojos}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Comparador entre dos aplicaciones del mismo examen */}
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
            <div className="flex items-start gap-3">
              <ArrowLeftRight className="w-5 h-5 text-[#1E3A5F] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">
                  Comparar el mismo examen entre dos aplicaciones
                </h2>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  Compara el desempeño de dos grupos o dos fechas distintas sobre el mismo banco para verificar si una corrección mejoró los reactivos.
                </p>
              </div>
            </div>

            {bancosConAplicaciones.length === 0 ? (
              <p className="text-[13px] text-slate-500">
                Registra al menos dos aplicaciones del mismo examen en la pantalla de Resultados para habilitar la comparación.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[12px] font-medium text-slate-700 mb-1">
                      Examen (banco)
                    </label>
                    <select
                      value={compareBancoId ?? bancosConAplicaciones[0]?.id ?? ''}
                      onChange={(e) => {
                        setCompareBancoId(Number(e.target.value));
                        setAppAId(null);
                        setAppBId(null);
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] bg-white text-slate-900"
                    >
                      {bancosConAplicaciones.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-slate-700 mb-1">
                      Aplicación 1 (referencia)
                    </label>
                    <select
                      disabled={appsDelBancoComparado.length < 2}
                      value={selectedAppA?.id ?? ''}
                      onChange={(e) => setAppAId(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] bg-white text-slate-900 disabled:bg-slate-50"
                    >
                      {appsDelBancoComparado.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.grupo} ({formatFechaCortaMx(a.fecha_aplicacion)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-slate-700 mb-1">
                      Aplicación 2 (comparada)
                    </label>
                    <select
                      disabled={appsDelBancoComparado.length < 2}
                      value={selectedAppB?.id ?? ''}
                      onChange={(e) => setAppBId(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] bg-white text-slate-900 disabled:bg-slate-50"
                    >
                      {appsDelBancoComparado.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.grupo} ({formatFechaCortaMx(a.fecha_aplicacion)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {appsDelBancoComparado.length < 2 ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-[13px] text-slate-600">
                    Este banco tiene actualmente {appsDelBancoComparado.length} aplicación registrada. Registra una segunda aplicación (por ejemplo, otro grupo o el botón "Probar con resultados de ejemplo" una segunda vez) para compararlas aquí lado a lado.
                  </div>
                ) : (
                  selectedAppA &&
                  selectedAppB && (
                    <div className="space-y-4">
                      {/* Resumen comparativo */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 text-[13px]">
                        <div>
                          <div className="text-slate-500 text-[12px]">Aplicación 1</div>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {selectedAppA.grupo}
                          </div>
                          <div className="font-mono-tabular text-slate-700 mt-1">
                            Promedio: <strong>{selectedAppA.promedio_general}%</strong> ·{' '}
                            {selectedAppA.total_alumnos} alumnos
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 text-[12px]">Aplicación 2</div>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {selectedAppB.grupo}
                          </div>
                          <div className="font-mono-tabular text-slate-700 mt-1">
                            Promedio: <strong>{selectedAppB.promedio_general}%</strong> ·{' '}
                            {selectedAppB.total_alumnos} alumnos
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 text-[12px]">Diferencia de promedio</div>
                          <div
                            className={`text-xl font-bold font-mono-tabular mt-1 ${
                              selectedAppB.promedio_general - selectedAppA.promedio_general >= 0
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            {selectedAppB.promedio_general - selectedAppA.promedio_general >= 0
                              ? '+'
                              : ''}
                            {selectedAppB.promedio_general - selectedAppA.promedio_general} pts
                          </div>
                        </div>
                      </div>

                      {/* Tabla comparativa reactivo por reactivo */}
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-[13px]">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                            <tr>
                              <th className="py-2.5 px-3 font-semibold w-16">#</th>
                              <th className="py-2.5 px-3 font-semibold">Pregunta</th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                Aciertos (Apl. 1)
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                Aciertos (Apl. 2)
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">Cambio</th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                Discrim. 1 → 2
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {selectedAppA.analisis.map((itemA) => {
                              const itemB = selectedAppB.analisis.find(
                                (x) => x.orden === itemA.orden
                              );
                              if (!itemB) return null;
                              const diffPct =
                                itemB.porcentajeAciertos - itemA.porcentajeAciertos;

                              return (
                                <tr key={itemA.orden} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-slate-600">
                                    #{itemA.orden}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-800 max-w-sm truncate">
                                    {itemA.pregunta}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                                    {itemA.porcentajeAciertos}%
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-900 font-medium">
                                    {itemB.porcentajeAciertos}%
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 text-right font-mono-tabular font-semibold ${
                                      diffPct > 0
                                        ? 'text-emerald-700'
                                        : diffPct < 0
                                          ? 'text-red-700'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    {diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono-tabular text-[12px] whitespace-nowrap">
                                    <span
                                      className={
                                        itemA.indiceDiscriminacion < 0
                                          ? 'text-red-700 font-semibold'
                                          : 'text-slate-600'
                                      }
                                    >
                                      {itemA.indiceDiscriminacion >= 0
                                        ? `+${itemA.indiceDiscriminacion.toFixed(2)}`
                                        : itemA.indiceDiscriminacion.toFixed(2)}
                                    </span>
                                    <span className="mx-1.5 text-slate-400">→</span>
                                    <span
                                      className={
                                        itemB.indiceDiscriminacion < 0
                                          ? 'text-red-700 font-semibold'
                                          : 'text-emerald-700 font-semibold'
                                      }
                                    >
                                      {itemB.indiceDiscriminacion >= 0
                                        ? `+${itemB.indiceDiscriminacion.toFixed(2)}`
                                        : itemB.indiceDiscriminacion.toFixed(2)}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
