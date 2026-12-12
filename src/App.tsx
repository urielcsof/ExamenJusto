import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuditScreen } from './components/AuditScreen';
import { ExportScreen } from './components/ExportScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { HomeScreen } from './components/HomeScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { Sidebar } from './components/Sidebar';
import {
  addReactivoToBanco,
  createBanco,
  deleteBanco,
  exportBackupBytes,
  getReactivosByBanco,
  getStorageDescription,
  importBackupBytes,
  initDatabase,
  listAplicaciones,
  listAuditorias,
  listBancos,
  listCorrecciones,
  listMovimientos,
  runAndSaveAuditoria,
  saveAplicacionExamen,
  updateReactivoWithHistory,
} from './db/sqliteStore';
import { SAMPLE_BANK_META, SAMPLE_REACTIVOS } from './engine/sampleData';
import {
  AplicacionExamen,
  AuditoriaRegistro,
  Banco,
  CorreccionRegistro,
  MovimientoRegistro,
  Reactivo,
  ReactivoInput,
  RespuestaAlumno,
  ScreenId,
} from './types';

export default function App() {
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState('Almacenamiento local SQLite');

  const [activeScreen, setActiveScreen] = useState<ScreenId>('inicio');
  const [bancos, setBancos] = useState<Banco[]>([]);
  const [selectedBancoId, setSelectedBancoId] = useState<number | null>(null);
  const [reactivos, setReactivos] = useState<Reactivo[]>([]);
  const [auditorias, setAuditorias] = useState<AuditoriaRegistro[]>([]);
  const [correcciones, setCorrecciones] = useState<CorreccionRegistro[]>([]);
  const [aplicaciones, setAplicaciones] = useState<AplicacionExamen[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoRegistro[]>([]);

  const refreshAll = useCallback((preferredBancoId?: number | null) => {
    const nextBancos = listBancos();
    setBancos(nextBancos);
    setAuditorias(listAuditorias());
    setCorrecciones(listCorrecciones());
    setAplicaciones(listAplicaciones());
    setMovimientos(listMovimientos());

    setSelectedBancoId((prev) => {
      const candidate =
        preferredBancoId !== undefined ? preferredBancoId : prev;
      if (candidate && nextBancos.some((b) => b.id === candidate)) {
        setReactivos(getReactivosByBanco(candidate));
        return candidate;
      }
      const fallback = nextBancos[0]?.id ?? null;
      setReactivos(fallback ? getReactivosByBanco(fallback) : []);
      return fallback;
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await initDatabase();
        const desc = await getStorageDescription();
        if (!active) return;
        setStorageInfo(desc);
        refreshAll();
        setReady(true);
      } catch (err) {
        if (!active) return;
        setInitError(
          err instanceof Error
            ? err.message
            : 'No fue posible abrir la base de datos local SQLite.'
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshAll]);

  const handleSelectBanco = useCallback((bancoId: number) => {
    setSelectedBancoId(bancoId);
    setReactivos(getReactivosByBanco(bancoId));
  }, []);

  const selectedBanco = useMemo(
    () => bancos.find((b) => b.id === selectedBancoId) ?? null,
    [bancos, selectedBancoId]
  );

  const correccionesBanco = useMemo(
    () =>
      selectedBancoId
        ? correcciones.filter((c) => c.banco_id === selectedBancoId)
        : [],
    [correcciones, selectedBancoId]
  );

  const aplicacionesBanco = useMemo(
    () =>
      selectedBancoId
        ? aplicaciones.filter((a) => a.banco_id === selectedBancoId)
        : [],
    [aplicaciones, selectedBancoId]
  );

  const handleCreateBankFromImport = async (
    nombre: string,
    materia: string,
    items: ReactivoInput[],
    origen: string
  ) => {
    const newId = await createBanco(nombre, materia, items, origen);
    refreshAll(newId);
    setActiveScreen('auditoria');
  };

  const handleLoadSampleBank = async () => {
    const existingSample = bancos.find(
      (b) => b.nombre === SAMPLE_BANK_META.nombre
    );
    const nombre = existingSample
      ? `${SAMPLE_BANK_META.nombre} (${bancos.length + 1})`
      : SAMPLE_BANK_META.nombre;

    const newId = await createBanco(
      nombre,
      SAMPLE_BANK_META.materia,
      SAMPLE_REACTIVOS,
      'creado con datos de ejemplo'
    );
    refreshAll(newId);
    setActiveScreen('auditoria');
  };

  const handleAddManualReactivo = async (
    targetBancoId: number | 'nuevo',
    nuevoNombre: string,
    nuevaMateria: string,
    reactivo: ReactivoInput
  ) => {
    if (targetBancoId === 'nuevo') {
      const newId = await createBanco(
        nuevoNombre,
        nuevaMateria,
        [reactivo],
        'creado manualmente'
      );
      refreshAll(newId);
    } else {
      await addReactivoToBanco(targetBancoId, reactivo);
      await runAndSaveAuditoria(targetBancoId);
      refreshAll(targetBancoId);
    }
  };

  const handleDeleteBanco = async (bancoId: number) => {
    await deleteBanco(bancoId);
    refreshAll(selectedBancoId === bancoId ? null : selectedBancoId);
  };

  const handleSaveReactivoEdit = async (
    reactivoId: number,
    updated: ReactivoInput
  ) => {
    await updateReactivoWithHistory(reactivoId, updated);
    if (selectedBancoId) {
      // Actualiza el registro de auditoría del banco y refresca la vista al instante
      await runAndSaveAuditoria(selectedBancoId);
      refreshAll(selectedBancoId);
    }
  };

  const handleRegisterAuditSnapshot = async () => {
    if (!selectedBancoId) return;
    await runAndSaveAuditoria(selectedBancoId);
    refreshAll(selectedBancoId);
  };

  const handleSaveAplicacion = async (
    grupo: string,
    fechaAplicacion: string,
    respuestas: RespuestaAlumno[]
  ) => {
    if (!selectedBancoId) {
      throw new Error('Selecciona un banco antes de registrar resultados.');
    }
    const saved = await saveAplicacionExamen(
      selectedBancoId,
      grupo,
      fechaAplicacion,
      respuestas
    );
    refreshAll(selectedBancoId);
    return saved;
  };

  const handleExportBackup = async () => {
    const bytes = await exportBackupBytes();
    refreshAll();
    return bytes;
  };

  const handleImportBackup = async (bytes: Uint8Array) => {
    const summary = await importBackupBytes(bytes);
    refreshAll(null);
    return summary;
  };

  if (initError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-red-200 p-6 space-y-3">
          <h1 className="text-lg font-bold text-red-900">
            Error al abrir la base de datos local
          </h1>
          <p className="text-[14px] text-slate-700">{initError}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB]">
        <div className="text-[14px] font-medium text-slate-600">
          Abriendo base de datos local de ExamenJusto…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-[#0F172A]">
      <Sidebar
        activeScreen={activeScreen}
        onSelectScreen={setActiveScreen}
        bancos={bancos}
        selectedBancoId={selectedBancoId}
        onSelectBanco={handleSelectBanco}
        storageInfo={storageInfo}
      />

      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-[1220px] mx-auto px-6 lg:px-8 py-7">
          {activeScreen === 'inicio' && (
            <HomeScreen
              bancos={bancos}
              selectedBancoId={selectedBancoId}
              onSelectBancoAndAudit={(id) => {
                handleSelectBanco(id);
                setActiveScreen('auditoria');
              }}
              onSelectBancoAndResults={(id) => {
                handleSelectBanco(id);
                setActiveScreen('resultados');
              }}
              onNavigateScreen={setActiveScreen}
              onCreateBankFromImport={handleCreateBankFromImport}
              onLoadSampleBank={handleLoadSampleBank}
              onAddManualReactivo={handleAddManualReactivo}
              onDeleteBanco={handleDeleteBanco}
            />
          )}

          {activeScreen === 'auditoria' && (
            <AuditScreen
              banco={selectedBanco}
              reactivos={reactivos}
              correccionesBanco={correccionesBanco}
              onSaveReactivoEdit={handleSaveReactivoEdit}
              onRegisterAuditSnapshot={handleRegisterAuditSnapshot}
              onGoHome={() => setActiveScreen('inicio')}
            />
          )}

          {activeScreen === 'resultados' && (
            <ResultsScreen
              banco={selectedBanco}
              reactivos={reactivos}
              aplicacionesBanco={aplicacionesBanco}
              onSaveAplicacion={handleSaveAplicacion}
              onGoHome={() => setActiveScreen('inicio')}
            />
          )}

          {activeScreen === 'registros' && (
            <HistoryScreen
              bancos={bancos}
              auditorias={auditorias}
              correcciones={correcciones}
              aplicaciones={aplicaciones}
              movimientos={movimientos}
            />
          )}

          {activeScreen === 'exportar' && (
            <ExportScreen
              banco={selectedBanco}
              reactivos={reactivos}
              onExportDatabaseBackup={handleExportBackup}
              onImportDatabaseBackup={handleImportBackup}
              onGoHome={() => setActiveScreen('inicio')}
            />
          )}
        </div>
      </main>
    </div>
  );
}
