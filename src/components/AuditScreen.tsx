import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  History,
  RefreshCw,
  Save,
  Search,
  X,
} from 'lucide-react';
import { APP_MEDIA } from '../assets/media';
import { auditBanco } from '../engine/auditEngine';
import {
  Banco,
  CorreccionRegistro,
  LetraOpcion,
  Reactivo,
  ReactivoInput,
  Semaforo,
} from '../types';
import { formatFechaHoraMx } from '../utils/formatters';
import { SafeImage } from './SafeImage';

interface AuditScreenProps {
  banco: Banco | null;
  reactivos: Reactivo[];
  correccionesBanco: CorreccionRegistro[];
  onSaveReactivoEdit: (reactivoId: number, updated: ReactivoInput) => Promise<void>;
  onRegisterAuditSnapshot: () => Promise<void>;
  onGoHome: () => void;
}

const NIVELES_COGNITIVOS = [
  'Recordar',
  'Comprender',
  'Aplicar',
  'Analizar',
  'Evaluar',
  'Crear',
];

function SemaforoLabel({ semaforo }: { semaforo: Semaforo }) {
  if (semaforo === 'rojo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-red-700 whitespace-nowrap shrink-0">
        <AlertCircle className="w-4 h-4 shrink-0" />
        Problema grave
      </span>
    );
  }
  if (semaforo === 'amarillo') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        Observación
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 whitespace-nowrap shrink-0">
      <CheckCircle2 className="w-4 h-4 shrink-0" />
      Bien
    </span>
  );
}

export const AuditScreen: React.FC<AuditScreenProps> = ({
  banco,
  reactivos,
  correccionesBanco,
  onSaveReactivoEdit,
  onRegisterAuditSnapshot,
  onGoHome,
}) => {
  const [filtroSemaforo, setFiltroSemaforo] = useState<'todos' | Semaforo>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<ReactivoInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const resultado = useMemo(() => auditBanco(reactivos), [reactivos]);

  const reactivoMap = useMemo(() => {
    const map = new Map<number, Reactivo>();
    reactivos.forEach((r) => map.set(r.id, r));
    return map;
  }, [reactivos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return resultado.reactivos.filter((item) => {
      if (filtroSemaforo !== 'todos' && item.semaforo !== filtroSemaforo) {
        return false;
      }
      if (!q) return true;
      const full = reactivoMap.get(item.reactivoId);
      const texto = [
        item.pregunta,
        full?.opcion_a,
        full?.opcion_b,
        full?.opcion_c,
        full?.opcion_d,
        full?.resultado_aprendizaje,
      ]
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    });
  }, [resultado.reactivos, filtroSemaforo, busqueda, reactivoMap]);

  if (!banco) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-7 p-8 flex flex-col justify-center space-y-3">
          <h1 className="text-[19px] font-semibold text-slate-900">
            Selecciona un banco para auditar
          </h1>
          <p className="text-[14px] text-slate-600 leading-relaxed">
            Primero importa un examen desde Excel o CSV, o carga los 10 reactivos de ejemplo desde la pantalla de inicio.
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
            src={APP_MEDIA.thumbAuditoria}
            alt="Lupa sobre hoja de evaluación de opción múltiple"
            fallbackTitle="Auditoría de reactivos"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  const startEditing = (r: Reactivo) => {
    setExpandedId(r.id);
    setEditingId(r.id);
    setEditDraft({
      pregunta: r.pregunta,
      opcion_a: r.opcion_a,
      opcion_b: r.opcion_b,
      opcion_c: r.opcion_c,
      opcion_d: r.opcion_d,
      respuesta_correcta: r.respuesta_correcta,
      resultado_aprendizaje: r.resultado_aprendizaje,
      nivel_cognitivo: r.nivel_cognitivo,
    });
  };

  const handleSaveEdit = async (reactivoId: number) => {
    if (!editDraft) return;
    setSaving(true);
    try {
      await onSaveReactivoEdit(reactivoId, editDraft);
      setEditingId(null);
      setEditDraft(null);
      setNotice(
        'Corrección guardada en el historial. El semáforo del reactivo y el resumen se actualizaron al instante.'
      );
      setTimeout(() => setNotice(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterAudit = async () => {
    setSaving(true);
    try {
      await onRegisterAuditSnapshot();
      setNotice('Auditoría registrada con fecha y hora en la pantalla de Registros.');
      setTimeout(() => setNotice(null), 4500);
    } finally {
      setSaving(false);
    }
  };

  const letras: LetraOpcion[] = ['A', 'B', 'C', 'D'];
  const maxBarPct = Math.max(
    45,
    resultado.distribucion.porcentajes.A,
    resultado.distribucion.porcentajes.B,
    resultado.distribucion.porcentajes.C,
    resultado.distribucion.porcentajes.D
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] text-slate-500">
            {banco.materia} · Última auditoría:{' '}
            <span className="tabular-nums">
              {banco.ultima_auditoria_en ? formatFechaHoraMx(banco.ultima_auditoria_en) : 'En curso'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight mt-0.5 truncate">
            Auditoría: {banco.nombre}
          </h1>
        </div>

        <button
          type="button"
          disabled={saving || reactivos.length === 0}
          onClick={handleRegisterAudit}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Guardar auditoría en registros
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Alerta de desbalance de claves (Regla 8) */}
      {resultado.desbalanceAlerta && (
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 flex flex-col sm:flex-row sm:items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-[13px]">
            <div className="font-semibold text-red-900">
              Problema del examen completo: desbalance de claves
            </div>
            <p className="text-red-800">{resultado.desbalanceDetalle}</p>
            <p className="text-red-900/90">
              <span className="font-medium">Sugerencia:</span> {resultado.desbalanceSugerencia}
            </p>
          </div>
        </div>
      )}

      {/* Resumen superior + Gráfica de barras de distribución de claves */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 4 indicadores de resumen */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="text-[13px] font-medium text-slate-600 mb-4">
            Estado general de los reactivos
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="pr-4 py-1">
              <div className="text-[12px] text-slate-500">Total</div>
              <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                {resultado.totalReactivos}
              </div>
              <div className="text-[12px] text-slate-500 mt-1">Reactivos auditados</div>
            </div>

            <div className="sm:px-4 py-1">
              <div className="text-[12px] text-emerald-700 font-medium">Bien</div>
              <div className="text-3xl font-bold text-emerald-700 tabular-nums mt-1">
                {resultado.bienCount}
              </div>
              <div className="text-[12px] text-slate-500 mt-1">Sin errores</div>
            </div>

            <div className="sm:px-4 py-1 pt-3 sm:pt-1">
              <div className="text-[12px] text-amber-700 font-medium">Observaciones</div>
              <div className="text-3xl font-bold text-amber-700 tabular-nums mt-1">
                {resultado.observacionesCount}
              </div>
              <div className="text-[12px] text-slate-500 mt-1">Mejora sugerida</div>
            </div>

            <div className="sm:pl-4 py-1 pt-3 sm:pt-1">
              <div className="text-[12px] text-red-700 font-medium">Problemas graves</div>
              <div className="text-3xl font-bold text-red-700 tabular-nums mt-1">
                {resultado.problemasCount}
              </div>
              <div className="text-[12px] text-slate-500 mt-1">Requieren corrección</div>
            </div>
          </div>
        </div>

        {/* Gráfica de barras de distribución de claves A, B, C, D */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[13px] font-medium text-slate-700">
              Distribución de respuestas correctas
            </div>
            <span className="text-[12px] text-slate-500 tabular-nums">
              Límite recomendado: 40%
            </span>
          </div>

          <div className="space-y-3">
            {letras.map((letra) => {
              const count = resultado.distribucion[letra];
              const pct = resultado.distribucion.porcentajes[letra];
              const excede = resultado.totalReactivos >= 3 && count / resultado.totalReactivos > 0.4;
              const widthPct = Math.min(100, (pct / maxBarPct) * 100);
              const thresholdLeftPct = Math.min(100, (40 / maxBarPct) * 100);

              return (
                <div key={letra} className="flex items-center gap-3">
                  <span className="w-7 text-[13px] font-mono-tabular font-semibold text-slate-800">
                    {letra}
                  </span>
                  <div className="flex-1 relative h-6 bg-slate-100 rounded-md overflow-hidden">
                    {/* Línea punteada de referencia en 40% */}
                    <div
                      style={{ left: `${thresholdLeftPct}%` }}
                      className="absolute top-0 bottom-0 border-l border-dashed border-slate-400/80 z-10 pointer-events-none"
                      title="Límite recomendado: 40%"
                    />
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-md transition-all duration-200 ${
                        excede ? 'bg-red-600' : 'bg-[#1E3A5F]'
                      }`}
                    />
                  </div>
                  <div
                    className={`w-20 text-right text-[12px] font-mono-tabular ${
                      excede ? 'text-red-700 font-semibold' : 'text-slate-600'
                    }`}
                  >
                    {count} ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filtros y buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(
            [
              { id: 'todos', label: `Todos (${resultado.totalReactivos})` },
              { id: 'rojo', label: `Problemas (${resultado.problemasCount})` },
              { id: 'amarillo', label: `Observaciones (${resultado.observacionesCount})` },
              { id: 'verde', label: `Bien (${resultado.bienCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFiltroSemaforo(tab.id)}
              className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                filtroSemaforo === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar en preguntas u opciones..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-[13px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
          />
        </div>
      </div>

      {/* Lista de reactivos auditados */}
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
        {filtrados.length === 0 ? (
          <div className="p-10 text-center text-[14px] text-slate-500">
            No hay reactivos que coincidan con el filtro seleccionado.
          </div>
        ) : (
          filtrados.map((item) => {
            const full = reactivoMap.get(item.reactivoId);
            if (!full) return null;
            const isExpanded = expandedId === full.id;
            const isEditing = editingId === full.id && editDraft !== null;
            const itemCorrecciones = correccionesBanco.filter(
              (c) => c.reactivo_id === full.id
            );

            return (
              <div key={full.id} className="transition-colors">
                {/* Fila resumen del reactivo */}
                <div
                  onClick={() => {
                    if (isEditing) return;
                    setExpandedId(isExpanded ? null : full.id);
                  }}
                  className={`px-5 py-4 flex items-start justify-between gap-4 cursor-pointer ${
                    isExpanded ? 'bg-[#F8FAFC]' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="font-mono-tabular text-[13px] font-semibold text-slate-500 pt-0.5 w-8 shrink-0">
                      #{item.orden}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[14px] font-medium text-slate-900 leading-snug">
                        {item.pregunta}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-500">
                        <SemaforoLabel semaforo={item.semaforo} />
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span>
                          Clave:{' '}
                          <strong className="text-slate-700 font-mono-tabular">
                            {item.respuestaCorrecta}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span>
                          {item.hallazgos.length === 0
                            ? 'Sin hallazgos detectados'
                            : `${item.hallazgos.length} ${
                                item.hallazgos.length === 1 ? 'hallazgo' : 'hallazgos'
                              }`}
                        </span>
                        {itemCorrecciones.length > 0 && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-[#1E3A5F] font-medium">
                              Corregido {itemCorrecciones.length}{' '}
                              {itemCorrecciones.length === 1 ? 'vez' : 'veces'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={isExpanded ? 'Contraer reactivo' : 'Abrir reactivo'}
                    className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200/60 shrink-0 cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Detalle y editor en la misma pantalla */}
                {isExpanded && (
                  <div className="px-5 pb-6 pt-3 bg-[#F8FAFC] border-t border-slate-200/80 space-y-5">
                    {isEditing && editDraft ? (
                      /* MODO EDICIÓN EN SITIO */
                      <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                          <h3 className="text-[14px] font-semibold text-slate-900">
                            Editar reactivo #{full.orden}
                          </h3>
                          <span className="text-[12px] text-slate-500">
                            Al guardar se registra el cambio y se vuelve a auditar al instante
                          </span>
                        </div>

                        <div>
                          <label className="block text-[12px] font-medium text-slate-700 mb-1">
                            Pregunta o enunciado
                          </label>
                          <textarea
                            rows={2}
                            value={editDraft.pregunta}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, pregunta: e.target.value })
                            }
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
                                <label className="block text-[12px] font-medium text-slate-700 mb-1">
                                  Opción {letra}{' '}
                                  {editDraft.respuesta_correcta === letra && (
                                    <span className="text-emerald-700 font-semibold">
                                      (Respuesta correcta)
                                    </span>
                                  )}
                                </label>
                                <input
                                  type="text"
                                  value={editDraft[key]}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, [key]: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[12px] font-medium text-slate-700 mb-1">
                              Respuesta correcta
                            </label>
                            <select
                              value={editDraft.respuesta_correcta}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  respuesta_correcta: e.target.value as LetraOpcion,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                            >
                              <option value="A">A</option>
                              <option value="B">B</option>
                              <option value="C">C</option>
                              <option value="D">D</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[12px] font-medium text-slate-700 mb-1">
                              Nivel cognitivo
                            </label>
                            <select
                              value={editDraft.nivel_cognitivo}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  nivel_cognitivo: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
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
                            <label className="block text-[12px] font-medium text-slate-700 mb-1">
                              Resultado de aprendizaje
                            </label>
                            <input
                              type="text"
                              value={editDraft.resultado_aprendizaje}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  resultado_aprendizaje: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/25 focus:border-[#1E3A5F]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditDraft(null);
                            }}
                            className="px-3.5 py-2 rounded-lg border border-slate-300 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveEdit(full.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-[13px] font-medium hover:bg-[#162D4C] disabled:opacity-50 cursor-pointer"
                          >
                            <Save className="w-4 h-4" />
                            Guardar corrección y reauditar
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* VISTA DETALLADA DE OPCIONES + HALLAZGOS */
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-[12px] text-slate-600 space-x-2">
                            <span>
                              <strong className="text-slate-700">Resultado de aprendizaje:</strong>{' '}
                              {full.resultado_aprendizaje || 'No especificado'}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span>
                              <strong className="text-slate-700">Nivel cognitivo:</strong>{' '}
                              {full.nivel_cognitivo || 'No especificado'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => startEditing(full)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E3A5F] text-[13px] font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Corregir reactivo
                          </button>
                        </div>

                        {/* Opciones A-D con correcta marcada */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {(
                            [
                              { letra: 'A', texto: full.opcion_a },
                              { letra: 'B', texto: full.opcion_b },
                              { letra: 'C', texto: full.opcion_c },
                              { letra: 'D', texto: full.opcion_d },
                            ] as Array<{ letra: LetraOpcion; texto: string }>
                          ).map((op) => {
                            const esCorrecta = full.respuesta_correcta === op.letra;
                            return (
                              <div
                                key={op.letra}
                                className={`px-3.5 py-2.5 rounded-lg border text-[13px] flex items-start gap-2.5 ${
                                  esCorrecta
                                    ? 'bg-emerald-50/70 border-emerald-300 text-slate-900'
                                    : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                <span
                                  className={`font-mono-tabular font-semibold shrink-0 ${
                                    esCorrecta ? 'text-emerald-800' : 'text-slate-500'
                                  }`}
                                >
                                  {op.letra})
                                </span>
                                <span className="flex-1 leading-snug">
                                  {op.texto || (
                                    <em className="text-red-600">(Opción vacía)</em>
                                  )}
                                </span>
                                {esCorrecta && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 shrink-0">
                                    <Check className="w-3.5 h-3.5" />
                                    Correcta
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Hallazgos de auditoría */}
                        <div className="space-y-2.5">
                          <div className="text-[13px] font-semibold text-slate-800">
                            Hallazgos de auditoría
                          </div>

                          {item.hallazgos.length === 0 ? (
                            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-[13px] text-emerald-900 flex items-center gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>
                                Este reactivo cumple con todas las reglas de construcción revisadas por ExamenJusto.
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {item.hallazgos.map((h) => {
                                const esProblema = h.severidad === 'problema';
                                return (
                                  <div
                                    key={h.reglaId}
                                    className={`rounded-lg border p-4 space-y-2 text-[13px] ${
                                      esProblema
                                        ? 'bg-red-50/60 border-red-200'
                                        : 'bg-amber-50/60 border-amber-200'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        className={`font-semibold ${
                                          esProblema ? 'text-red-900' : 'text-amber-900'
                                        }`}
                                      >
                                        {h.titulo}
                                      </span>
                                      <span
                                        className={`text-[12px] font-medium ${
                                          esProblema ? 'text-red-700' : 'text-amber-700'
                                        }`}
                                      >
                                        {esProblema ? 'Problema grave' : 'Observación'}
                                      </span>
                                    </div>
                                    <p className="text-slate-800">
                                      <strong className="font-medium text-slate-900">
                                        Qué se detectó:
                                      </strong>{' '}
                                      {h.queSeDetecto}
                                    </p>
                                    <p className="text-slate-700">
                                      <strong className="font-medium text-slate-900">
                                        Por qué es un problema:
                                      </strong>{' '}
                                      {h.porQueEsProblema}
                                    </p>
                                    <p className="text-slate-800">
                                      <strong className="font-medium text-[#1E3A5F]">
                                        Sugerencia de corrección:
                                      </strong>{' '}
                                      {h.sugerencia}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Últimas correcciones de este reactivo */}
                        {itemCorrecciones.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 space-y-2">
                            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
                              <History className="w-3.5 h-3.5" />
                              Correcciones registradas en este reactivo
                            </div>
                            <div className="space-y-1.5">
                              {itemCorrecciones.slice(0, 3).map((corr) => (
                                <div
                                  key={corr.id}
                                  className="text-[12px] text-slate-600 flex flex-wrap items-center gap-x-2"
                                >
                                  <span className="font-mono-tabular text-slate-500">
                                    {formatFechaHoraMx(corr.fecha_hora)}
                                  </span>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  <span>{corr.resumen_cambio}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
