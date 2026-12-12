import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { auditBanco } from '../engine/auditEngine';
import { analyzeStudentResponses } from '../engine/resultsEngine';
import {
  AnalisisReactivoResultado,
  AplicacionExamen,
  AuditoriaRegistro,
  Banco,
  CorreccionRegistro,
  DistribucionClaves,
  LetraOpcion,
  MovimientoRegistro,
  Reactivo,
  ReactivoAuditado,
  ReactivoInput,
  RespuestaAlumno,
  TipoMovimiento,
} from '../types';
import { nowLocalTimestamp } from '../utils/formatters';

const IDB_NAME = 'ExamenJustoLocalSQLite';
const IDB_STORE = 'databases';
const IDB_KEY = 'examenjusto_sqlite_v1';

let sqlPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<void> | null = null;

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStoredBytes(): Promise<Uint8Array | null> {
  if (window.examenJustoDesktop?.isElectron) {
    const arr = await window.examenJustoDesktop.readDatabase();
    return arr && arr.length > 0 ? new Uint8Array(arr) : null;
  }

  try {
    const idb = await openIndexedDb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const res = req.result;
        if (res instanceof Uint8Array) resolve(res);
        else if (res instanceof ArrayBuffer) resolve(new Uint8Array(res));
        else resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeStoredBytes(bytes: Uint8Array): Promise<void> {
  if (window.examenJustoDesktop?.isElectron) {
    await window.examenJustoDesktop.writeDatabase(Array.from(bytes));
    return;
  }

  const idb = await openIndexedDb();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(bytes, IDB_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function getSqlModule(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => wasmUrl,
    });
  }
  return sqlPromise;
}

function applySchema(db: Database): void {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS bancos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      materia TEXT NOT NULL,
      creado_en TEXT NOT NULL,
      actualizado_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reactivos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      banco_id INTEGER NOT NULL,
      orden INTEGER NOT NULL,
      pregunta TEXT NOT NULL,
      opcion_a TEXT NOT NULL,
      opcion_b TEXT NOT NULL,
      opcion_c TEXT NOT NULL,
      opcion_d TEXT NOT NULL,
      respuesta_correcta TEXT NOT NULL,
      resultado_aprendizaje TEXT NOT NULL DEFAULT '',
      nivel_cognitivo TEXT NOT NULL DEFAULT '',
      creado_en TEXT NOT NULL,
      actualizado_en TEXT NOT NULL,
      FOREIGN KEY (banco_id) REFERENCES bancos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auditorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      banco_id INTEGER NOT NULL,
      fecha_hora TEXT NOT NULL,
      total_reactivos INTEGER NOT NULL,
      bien_count INTEGER NOT NULL,
      observaciones_count INTEGER NOT NULL,
      problemas_count INTEGER NOT NULL,
      desbalance_alerta INTEGER NOT NULL DEFAULT 0,
      desbalance_detalle TEXT NOT NULL DEFAULT '',
      distribucion_json TEXT NOT NULL,
      hallazgos_json TEXT NOT NULL,
      FOREIGN KEY (banco_id) REFERENCES bancos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS correcciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      banco_id INTEGER NOT NULL,
      reactivo_id INTEGER NOT NULL,
      reactivo_orden INTEGER NOT NULL,
      fecha_hora TEXT NOT NULL,
      resumen_cambio TEXT NOT NULL,
      antes_json TEXT NOT NULL,
      despues_json TEXT NOT NULL,
      FOREIGN KEY (banco_id) REFERENCES bancos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS aplicaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      banco_id INTEGER NOT NULL,
      grupo TEXT NOT NULL,
      fecha_aplicacion TEXT NOT NULL,
      creado_en TEXT NOT NULL,
      total_alumnos INTEGER NOT NULL,
      promedio_general REAL NOT NULL,
      respuestas_json TEXT NOT NULL,
      analisis_json TEXT NOT NULL,
      FOREIGN KEY (banco_id) REFERENCES bancos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL,
      banco_id INTEGER,
      banco_nombre TEXT NOT NULL DEFAULT '',
      descripcion TEXT NOT NULL,
      fecha_hora TEXT NOT NULL
    );
  `);
}

function getDb(): Database {
  if (!dbInstance) {
    throw new Error('La base de datos local todavía no está inicializada.');
  }
  return dbInstance;
}

async function persist(): Promise<void> {
  const db = getDb();
  const data = db.export();
  await writeStoredBytes(data);
}

function queryAll<T extends Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function getLastInsertId(): number {
  const rows = queryAll<{ id: number }>('SELECT last_insert_rowid() AS id');
  return Number(rows[0]?.id || 0);
}

function logMovimientoInternal(
  tipo: TipoMovimiento,
  bancoId: number | null,
  bancoNombre: string,
  descripcion: string,
  fechaHora: string
): void {
  const db = getDb();
  db.run(
    `INSERT INTO movimientos (tipo, banco_id, banco_nombre, descripcion, fecha_hora)
     VALUES (?, ?, ?, ?, ?)`,
    [tipo, bancoId, bancoNombre, descripcion, fechaHora]
  );
}

export async function initDatabase(): Promise<void> {
  if (dbInstance) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await getSqlModule();
    const saved = await readStoredBytes();
    if (saved && saved.byteLength > 0) {
      try {
        dbInstance = new SQL.Database(saved);
        applySchema(dbInstance);
      } catch {
        dbInstance = new SQL.Database();
        applySchema(dbInstance);
        await persist();
      }
    } else {
      dbInstance = new SQL.Database();
      applySchema(dbInstance);
      await persist();
    }
  })();

  return initPromise;
}

export async function getStorageDescription(): Promise<string> {
  if (window.examenJustoDesktop?.isElectron) {
    try {
      return await window.examenJustoDesktop.getDatabasePath();
    } catch {
      return 'Carpeta de datos local (SQLite)';
    }
  }
  return 'Almacenamiento local SQLite en este equipo';
}

export function listBancos(): Banco[] {
  const rows = queryAll<{
    id: number;
    nombre: string;
    materia: string;
    creado_en: string;
    actualizado_en: string;
    total_reactivos: number;
  }>(`
    SELECT
      b.id,
      b.nombre,
      b.materia,
      b.creado_en,
      b.actualizado_en,
      (SELECT COUNT(*) FROM reactivos r WHERE r.banco_id = b.id) AS total_reactivos
    FROM bancos b
    ORDER BY b.actualizado_en DESC, b.id DESC
  `);

  return rows.map((b) => {
    const lastAudit = queryAll<{
      fecha_hora: string;
      bien_count: number;
      observaciones_count: number;
      problemas_count: number;
      desbalance_alerta: number;
    }>(
      `SELECT fecha_hora, bien_count, observaciones_count, problemas_count, desbalance_alerta
       FROM auditorias
       WHERE banco_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [b.id]
    )[0];

    return {
      id: Number(b.id),
      nombre: String(b.nombre),
      materia: String(b.materia),
      creado_en: String(b.creado_en),
      actualizado_en: String(b.actualizado_en),
      total_reactivos: Number(b.total_reactivos || 0),
      ultima_auditoria_en: lastAudit ? String(lastAudit.fecha_hora) : null,
      ultimo_resumen: lastAudit
        ? {
            bien: Number(lastAudit.bien_count),
            observaciones: Number(lastAudit.observaciones_count),
            problemas: Number(lastAudit.problemas_count),
            desbalance: Boolean(lastAudit.desbalance_alerta),
          }
        : null,
    };
  });
}

export function getReactivosByBanco(bancoId: number): Reactivo[] {
  const rows = queryAll<{
    id: number;
    banco_id: number;
    orden: number;
    pregunta: string;
    opcion_a: string;
    opcion_b: string;
    opcion_c: string;
    opcion_d: string;
    respuesta_correcta: string;
    resultado_aprendizaje: string;
    nivel_cognitivo: string;
    creado_en: string;
    actualizado_en: string;
  }>(
    `SELECT * FROM reactivos WHERE banco_id = ? ORDER BY orden ASC, id ASC`,
    [bancoId]
  );

  return rows.map((r) => ({
    id: Number(r.id),
    banco_id: Number(r.banco_id),
    orden: Number(r.orden),
    pregunta: String(r.pregunta),
    opcion_a: String(r.opcion_a),
    opcion_b: String(r.opcion_b),
    opcion_c: String(r.opcion_c),
    opcion_d: String(r.opcion_d),
    respuesta_correcta: (String(r.respuesta_correcta).toUpperCase() as LetraOpcion) || 'A',
    resultado_aprendizaje: String(r.resultado_aprendizaje || ''),
    nivel_cognitivo: String(r.nivel_cognitivo || ''),
    creado_en: String(r.creado_en),
    actualizado_en: String(r.actualizado_en),
  }));
}

export async function createBanco(
  nombre: string,
  materia: string,
  reactivos: ReactivoInput[],
  origenDescripcion = 'creado'
): Promise<number> {
  const db = getDb();
  const ts = nowLocalTimestamp();
  const cleanNombre = nombre.trim() || 'Banco sin título';
  const cleanMateria = materia.trim() || 'General';

  db.run(
    `INSERT INTO bancos (nombre, materia, creado_en, actualizado_en) VALUES (?, ?, ?, ?)`,
    [cleanNombre, cleanMateria, ts, ts]
  );
  const bancoId = getLastInsertId();

  reactivos.forEach((r, idx) => {
    db.run(
      `INSERT INTO reactivos
       (banco_id, orden, pregunta, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, resultado_aprendizaje, nivel_cognitivo, creado_en, actualizado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bancoId,
        idx + 1,
        r.pregunta.trim(),
        r.opcion_a.trim(),
        r.opcion_b.trim(),
        r.opcion_c.trim(),
        r.opcion_d.trim(),
        r.respuesta_correcta,
        r.resultado_aprendizaje.trim(),
        r.nivel_cognitivo.trim(),
        ts,
        ts,
      ]
    );
  });

  logMovimientoInternal(
    'banco_creado',
    bancoId,
    cleanNombre,
    `Banco ${origenDescripcion} (${cleanMateria}) con ${reactivos.length} reactivos.`,
    ts
  );

  // Ejecutar primera auditoría automáticamente si ya tiene reactivos
  if (reactivos.length > 0) {
    saveAuditoriaInternal(bancoId, cleanNombre, ts);
  }

  await persist();
  return bancoId;
}

export async function deleteBanco(bancoId: number): Promise<void> {
  const db = getDb();
  const ts = nowLocalTimestamp();
  const existing = queryAll<{ nombre: string }>('SELECT nombre FROM bancos WHERE id = ?', [bancoId])[0];
  const nombre = existing?.nombre ? String(existing.nombre) : `Banco #${bancoId}`;

  db.run('PRAGMA foreign_keys = ON');
  db.run('DELETE FROM bancos WHERE id = ?', [bancoId]);

  logMovimientoInternal(
    'banco_eliminado',
    null,
    nombre,
    `Se eliminó el banco "${nombre}" junto con sus reactivos y auditorías.`,
    ts
  );

  await persist();
}

export async function addReactivoToBanco(
  bancoId: number,
  input: ReactivoInput
): Promise<number> {
  const db = getDb();
  const ts = nowLocalTimestamp();
  const banco = queryAll<{ nombre: string }>('SELECT nombre FROM bancos WHERE id = ?', [bancoId])[0];
  const bancoNombre = banco ? String(banco.nombre) : `Banco #${bancoId}`;

  const maxOrderRow = queryAll<{ max_orden: number | null }>(
    'SELECT MAX(orden) AS max_orden FROM reactivos WHERE banco_id = ?',
    [bancoId]
  )[0];
  const nextOrden = Number(maxOrderRow?.max_orden || 0) + 1;

  db.run(
    `INSERT INTO reactivos
     (banco_id, orden, pregunta, opcion_a, opcion_b, opcion_c, opcion_d, respuesta_correcta, resultado_aprendizaje, nivel_cognitivo, creado_en, actualizado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      bancoId,
      nextOrden,
      input.pregunta.trim(),
      input.opcion_a.trim(),
      input.opcion_b.trim(),
      input.opcion_c.trim(),
      input.opcion_d.trim(),
      input.respuesta_correcta,
      input.resultado_aprendizaje.trim(),
      input.nivel_cognitivo.trim(),
      ts,
      ts,
    ]
  );
  const reactivoId = getLastInsertId();

  db.run('UPDATE bancos SET actualizado_en = ? WHERE id = ?', [ts, bancoId]);
  logMovimientoInternal(
    'reactivo_agregado',
    bancoId,
    bancoNombre,
    `Se agregó manualmente el reactivo #${nextOrden}.`,
    ts
  );

  await persist();
  return reactivoId;
}

export async function deleteReactivo(reactivoId: number): Promise<void> {
  const db = getDb();
  const ts = nowLocalTimestamp();
  const row = queryAll<{ banco_id: number; orden: number }>(
    'SELECT banco_id, orden FROM reactivos WHERE id = ?',
    [reactivoId]
  )[0];
  if (!row) return;

  const bancoId = Number(row.banco_id);
  db.run('DELETE FROM reactivos WHERE id = ?', [reactivoId]);

  // Reenumerar orden de forma limpia
  const remaining = getReactivosByBanco(bancoId);
  remaining.forEach((r, idx) => {
    db.run('UPDATE reactivos SET orden = ? WHERE id = ?', [idx + 1, r.id]);
  });

  db.run('UPDATE bancos SET actualizado_en = ? WHERE id = ?', [ts, bancoId]);
  await persist();
}

function summarizeChanges(antes: ReactivoInput, despues: ReactivoInput): string {
  const cambios: string[] = [];
  if (antes.pregunta !== despues.pregunta) cambios.push('enunciado');
  if (antes.opcion_a !== despues.opcion_a) cambios.push('opción A');
  if (antes.opcion_b !== despues.opcion_b) cambios.push('opción B');
  if (antes.opcion_c !== despues.opcion_c) cambios.push('opción C');
  if (antes.opcion_d !== despues.opcion_d) cambios.push('opción D');
  if (antes.respuesta_correcta !== despues.respuesta_correcta) {
    cambios.push(`clave (${antes.respuesta_correcta} → ${despues.respuesta_correcta})`);
  }
  if (antes.resultado_aprendizaje !== despues.resultado_aprendizaje) {
    cambios.push('resultado de aprendizaje');
  }
  if (antes.nivel_cognitivo !== despues.nivel_cognitivo) {
    cambios.push('nivel cognitivo');
  }
  if (cambios.length === 0) return 'Actualización sin cambios de texto';
  return `Se modificó: ${cambios.join(', ')}.`;
}

export async function updateReactivoWithHistory(
  reactivoId: number,
  nuevo: ReactivoInput
): Promise<CorreccionRegistro | null> {
  const db = getDb();
  const ts = nowLocalTimestamp();

  const actualRow = queryAll<{
    id: number;
    banco_id: number;
    orden: number;
    pregunta: string;
    opcion_a: string;
    opcion_b: string;
    opcion_c: string;
    opcion_d: string;
    respuesta_correcta: string;
    resultado_aprendizaje: string;
    nivel_cognitivo: string;
  }>('SELECT * FROM reactivos WHERE id = ?', [reactivoId])[0];

  if (!actualRow) return null;

  const bancoId = Number(actualRow.banco_id);
  const orden = Number(actualRow.orden);
  const bancoRow = queryAll<{ nombre: string }>('SELECT nombre FROM bancos WHERE id = ?', [bancoId])[0];
  const bancoNombre = bancoRow ? String(bancoRow.nombre) : `Banco #${bancoId}`;

  const antes: ReactivoInput = {
    pregunta: String(actualRow.pregunta),
    opcion_a: String(actualRow.opcion_a),
    opcion_b: String(actualRow.opcion_b),
    opcion_c: String(actualRow.opcion_c),
    opcion_d: String(actualRow.opcion_d),
    respuesta_correcta: (String(actualRow.respuesta_correcta) as LetraOpcion) || 'A',
    resultado_aprendizaje: String(actualRow.resultado_aprendizaje || ''),
    nivel_cognitivo: String(actualRow.nivel_cognitivo || ''),
  };

  const despues: ReactivoInput = {
    pregunta: nuevo.pregunta.trim(),
    opcion_a: nuevo.opcion_a.trim(),
    opcion_b: nuevo.opcion_b.trim(),
    opcion_c: nuevo.opcion_c.trim(),
    opcion_d: nuevo.opcion_d.trim(),
    respuesta_correcta: nuevo.respuesta_correcta,
    resultado_aprendizaje: nuevo.resultado_aprendizaje.trim(),
    nivel_cognitivo: nuevo.nivel_cognitivo.trim(),
  };

  const resumen = summarizeChanges(antes, despues);

  db.run(
    `UPDATE reactivos
     SET pregunta = ?, opcion_a = ?, opcion_b = ?, opcion_c = ?, opcion_d = ?,
         respuesta_correcta = ?, resultado_aprendizaje = ?, nivel_cognitivo = ?, actualizado_en = ?
     WHERE id = ?`,
    [
      despues.pregunta,
      despues.opcion_a,
      despues.opcion_b,
      despues.opcion_c,
      despues.opcion_d,
      despues.respuesta_correcta,
      despues.resultado_aprendizaje,
      despues.nivel_cognitivo,
      ts,
      reactivoId,
    ]
  );

  db.run(
    `INSERT INTO correcciones
     (banco_id, reactivo_id, reactivo_orden, fecha_hora, resumen_cambio, antes_json, despues_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      bancoId,
      reactivoId,
      orden,
      ts,
      resumen,
      JSON.stringify(antes),
      JSON.stringify(despues),
    ]
  );
  const correccionId = getLastInsertId();

  db.run('UPDATE bancos SET actualizado_en = ? WHERE id = ?', [ts, bancoId]);

  logMovimientoInternal(
    'reactivo_corregido',
    bancoId,
    bancoNombre,
    `Reactivo #${orden} corregido. ${resumen}`,
    ts
  );

  await persist();

  return {
    id: correccionId,
    banco_id: bancoId,
    banco_nombre: bancoNombre,
    reactivo_id: reactivoId,
    reactivo_orden: orden,
    fecha_hora: ts,
    resumen_cambio: resumen,
    antes,
    despues,
  };
}

function saveAuditoriaInternal(
  bancoId: number,
  bancoNombre: string,
  ts: string
): AuditoriaRegistro {
  const db = getDb();
  const reactivos = getReactivosByBanco(bancoId);
  const resultado = auditBanco(reactivos);

  db.run(
    `INSERT INTO auditorias
     (banco_id, fecha_hora, total_reactivos, bien_count, observaciones_count, problemas_count, desbalance_alerta, desbalance_detalle, distribucion_json, hallazgos_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      bancoId,
      ts,
      resultado.totalReactivos,
      resultado.bienCount,
      resultado.observacionesCount,
      resultado.problemasCount,
      resultado.desbalanceAlerta ? 1 : 0,
      resultado.desbalanceDetalle,
      JSON.stringify(resultado.distribucion),
      JSON.stringify(resultado.reactivos),
    ]
  );
  const id = getLastInsertId();

  db.run('UPDATE bancos SET actualizado_en = ? WHERE id = ?', [ts, bancoId]);
  logMovimientoInternal(
    'auditoria_ejecutada',
    bancoId,
    bancoNombre,
    `Auditoría registrada: ${resultado.bienCount} bien, ${resultado.observacionesCount} con observaciones y ${resultado.problemasCount} con problemas graves.${resultado.desbalanceAlerta ? ' Alerta de desbalance de claves.' : ''}`,
    ts
  );

  return {
    id,
    banco_id: bancoId,
    banco_nombre: bancoNombre,
    fecha_hora: ts,
    total_reactivos: resultado.totalReactivos,
    bien_count: resultado.bienCount,
    observaciones_count: resultado.observacionesCount,
    problemas_count: resultado.problemasCount,
    desbalance_alerta: resultado.desbalanceAlerta,
    desbalance_detalle: resultado.desbalanceDetalle,
    distribucion: resultado.distribucion,
    hallazgos: resultado.reactivos,
  };
}

export async function runAndSaveAuditoria(bancoId: number): Promise<AuditoriaRegistro> {
  const ts = nowLocalTimestamp();
  const bancoRow = queryAll<{ nombre: string }>('SELECT nombre FROM bancos WHERE id = ?', [bancoId])[0];
  const bancoNombre = bancoRow ? String(bancoRow.nombre) : `Banco #${bancoId}`;
  const registro = saveAuditoriaInternal(bancoId, bancoNombre, ts);
  await persist();
  return registro;
}

export function listAuditorias(bancoId?: number): AuditoriaRegistro[] {
  const sql = bancoId
    ? `SELECT a.*, b.nombre AS banco_nombre
       FROM auditorias a
       LEFT JOIN bancos b ON b.id = a.banco_id
       WHERE a.banco_id = ?
       ORDER BY a.id DESC`
    : `SELECT a.*, b.nombre AS banco_nombre
       FROM auditorias a
       LEFT JOIN bancos b ON b.id = a.banco_id
       ORDER BY a.id DESC`;

  const rows = queryAll<{
    id: number;
    banco_id: number;
    banco_nombre: string;
    fecha_hora: string;
    total_reactivos: number;
    bien_count: number;
    observaciones_count: number;
    problemas_count: number;
    desbalance_alerta: number;
    desbalance_detalle: string;
    distribucion_json: string;
    hallazgos_json: string;
  }>(sql, bancoId ? [bancoId] : []);

  return rows.map((r) => ({
    id: Number(r.id),
    banco_id: Number(r.banco_id),
    banco_nombre: String(r.banco_nombre || `Banco #${r.banco_id}`),
    fecha_hora: String(r.fecha_hora),
    total_reactivos: Number(r.total_reactivos),
    bien_count: Number(r.bien_count),
    observaciones_count: Number(r.observaciones_count),
    problemas_count: Number(r.problemas_count),
    desbalance_alerta: Boolean(r.desbalance_alerta),
    desbalance_detalle: String(r.desbalance_detalle || ''),
    distribucion: JSON.parse(String(r.distribucion_json)) as DistribucionClaves,
    hallazgos: JSON.parse(String(r.hallazgos_json)) as ReactivoAuditado[],
  }));
}

export function listCorrecciones(bancoId?: number, reactivoId?: number): CorreccionRegistro[] {
  let sql = `
    SELECT c.*, b.nombre AS banco_nombre
    FROM correcciones c
    LEFT JOIN bancos b ON b.id = c.banco_id
  `;
  const params: number[] = [];
  const clauses: string[] = [];
  if (bancoId) {
    clauses.push('c.banco_id = ?');
    params.push(bancoId);
  }
  if (reactivoId) {
    clauses.push('c.reactivo_id = ?');
    params.push(reactivoId);
  }
  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }
  sql += ' ORDER BY c.id DESC';

  const rows = queryAll<{
    id: number;
    banco_id: number;
    banco_nombre: string;
    reactivo_id: number;
    reactivo_orden: number;
    fecha_hora: string;
    resumen_cambio: string;
    antes_json: string;
    despues_json: string;
  }>(sql, params);

  return rows.map((r) => ({
    id: Number(r.id),
    banco_id: Number(r.banco_id),
    banco_nombre: String(r.banco_nombre || `Banco #${r.banco_id}`),
    reactivo_id: Number(r.reactivo_id),
    reactivo_orden: Number(r.reactivo_orden),
    fecha_hora: String(r.fecha_hora),
    resumen_cambio: String(r.resumen_cambio),
    antes: JSON.parse(String(r.antes_json)) as ReactivoInput,
    despues: JSON.parse(String(r.despues_json)) as ReactivoInput,
  }));
}

export async function saveAplicacionExamen(
  bancoId: number,
  grupo: string,
  fechaAplicacion: string,
  respuestas: RespuestaAlumno[]
): Promise<AplicacionExamen> {
  const db = getDb();
  const ts = nowLocalTimestamp();
  const bancoRow = queryAll<{ nombre: string }>('SELECT nombre FROM bancos WHERE id = ?', [bancoId])[0];
  const bancoNombre = bancoRow ? String(bancoRow.nombre) : `Banco #${bancoId}`;
  const reactivos = getReactivosByBanco(bancoId);

  const resumen = analyzeStudentResponses(reactivos, respuestas);
  const cleanGrupo = grupo.trim() || 'Grupo general';
  const cleanFecha = fechaAplicacion.trim() || ts.slice(0, 10);

  db.run(
    `INSERT INTO aplicaciones
     (banco_id, grupo, fecha_aplicacion, creado_en, total_alumnos, promedio_general, respuestas_json, analisis_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      bancoId,
      cleanGrupo,
      cleanFecha,
      ts,
      resumen.totalAlumnos,
      resumen.promedioGeneral,
      JSON.stringify(respuestas),
      JSON.stringify(resumen.analisis),
    ]
  );
  const id = getLastInsertId();

  const rojos = resumen.analisis.filter((a) => a.semaforo === 'rojo').length;
  db.run('UPDATE bancos SET actualizado_en = ? WHERE id = ?', [ts, bancoId]);
  logMovimientoInternal(
    'aplicacion_registrada',
    bancoId,
    bancoNombre,
    `Resultados registrados para "${cleanGrupo}" (${resumen.totalAlumnos} alumnos, promedio ${resumen.promedioGeneral}%${rojos > 0 ? `, ${rojos} reactivo(s) discriminan al revés` : ''}).`,
    ts
  );

  await persist();

  return {
    id,
    banco_id: bancoId,
    banco_nombre: bancoNombre,
    grupo: cleanGrupo,
    fecha_aplicacion: cleanFecha,
    creado_en: ts,
    total_alumnos: resumen.totalAlumnos,
    promedio_general: resumen.promedioGeneral,
    respuestas,
    analisis: resumen.analisis,
  };
}

export function listAplicaciones(bancoId?: number): AplicacionExamen[] {
  const sql = bancoId
    ? `SELECT ap.*, b.nombre AS banco_nombre
       FROM aplicaciones ap
       LEFT JOIN bancos b ON b.id = ap.banco_id
       WHERE ap.banco_id = ?
       ORDER BY ap.id DESC`
    : `SELECT ap.*, b.nombre AS banco_nombre
       FROM aplicaciones ap
       LEFT JOIN bancos b ON b.id = ap.banco_id
       ORDER BY ap.id DESC`;

  const rows = queryAll<{
    id: number;
    banco_id: number;
    banco_nombre: string;
    grupo: string;
    fecha_aplicacion: string;
    creado_en: string;
    total_alumnos: number;
    promedio_general: number;
    respuestas_json: string;
    analisis_json: string;
  }>(sql, bancoId ? [bancoId] : []);

  return rows.map((r) => ({
    id: Number(r.id),
    banco_id: Number(r.banco_id),
    banco_nombre: String(r.banco_nombre || `Banco #${r.banco_id}`),
    grupo: String(r.grupo),
    fecha_aplicacion: String(r.fecha_aplicacion),
    creado_en: String(r.creado_en),
    total_alumnos: Number(r.total_alumnos),
    promedio_general: Number(r.promedio_general),
    respuestas: JSON.parse(String(r.respuestas_json)) as RespuestaAlumno[],
    analisis: JSON.parse(String(r.analisis_json)) as AnalisisReactivoResultado[],
  }));
}

export async function deleteAplicacion(aplicacionId: number): Promise<void> {
  const db = getDb();
  db.run('DELETE FROM aplicaciones WHERE id = ?', [aplicacionId]);
  await persist();
}

export function listMovimientos(): MovimientoRegistro[] {
  const rows = queryAll<{
    id: number;
    tipo: string;
    banco_id: number | null;
    banco_nombre: string;
    descripcion: string;
    fecha_hora: string;
  }>(`SELECT * FROM movimientos ORDER BY id DESC LIMIT 300`);

  return rows.map((r) => ({
    id: Number(r.id),
    tipo: r.tipo as TipoMovimiento,
    banco_id: r.banco_id !== null ? Number(r.banco_id) : null,
    banco_nombre: String(r.banco_nombre || ''),
    descripcion: String(r.descripcion),
    fecha_hora: String(r.fecha_hora),
  }));
}

export async function exportBackupBytes(): Promise<Uint8Array> {
  const ts = nowLocalTimestamp();
  logMovimientoInternal(
    'respaldo_exportado',
    null,
    'Base de datos completa',
    'Se exportó un archivo de respaldo completo de ExamenJusto.',
    ts
  );
  await persist();
  return getDb().export();
}

export async function importBackupBytes(
  bytes: Uint8Array
): Promise<{ bancos: number; reactivos: number; auditorias: number; aplicaciones: number }> {
  const SQL = await getSqlModule();
  let candidate: Database | null = null;

  try {
    candidate = new SQL.Database(bytes);
    const tablesRes = candidate.exec(
      `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('bancos', 'reactivos', 'auditorias', 'correcciones', 'aplicaciones')`
    );
    const foundNames = new Set(
      (tablesRes[0]?.values || []).map((row) => String(row[0]))
    );
    if (!foundNames.has('bancos') || !foundNames.has('reactivos')) {
      candidate.close();
      throw new Error('El archivo seleccionado no corresponde a un respaldo válido de ExamenJusto.');
    }

    applySchema(candidate);

    // Reemplazar instancia activa
    if (dbInstance) {
      dbInstance.close();
    }
    dbInstance = candidate;

    const ts = nowLocalTimestamp();
    logMovimientoInternal(
      'respaldo_importado',
      null,
      'Base de datos completa',
      'Se restauró la base de datos desde un archivo de respaldo externo.',
      ts
    );

    await persist();

    const countOf = (table: string): number => {
      const res = queryAll<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table}`);
      return Number(res[0]?.c || 0);
    };

    return {
      bancos: countOf('bancos'),
      reactivos: countOf('reactivos'),
      auditorias: countOf('auditorias'),
      aplicaciones: countOf('aplicaciones'),
    };
  } catch (err) {
    if (candidate && candidate !== dbInstance) {
      candidate.close();
    }
    throw err instanceof Error
      ? err
      : new Error('No fue posible abrir el archivo de respaldo. Verifica que sea un archivo .sqlite de ExamenJusto.');
  }
}
