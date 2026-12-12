export function nowLocalTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatFechaHoraMx(ts?: string | null): string {
  if (!ts) return 'Sin registro';
  const normalized = ts.includes('T') ? ts : ts.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return ts;

  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const dia = d.getDate();
  const mes = meses[d.getMonth()];
  const anio = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dia} ${mes} ${anio}, ${hh}:${mm}`;
}

export function formatFechaCortaMx(fecha?: string | null): string {
  if (!fecha) return 'Sin fecha';
  const parts = fecha.slice(0, 10).split('-');
  if (parts.length !== 3) return fecha;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const anio = Number(parts[0]);
  const mes = Number(parts[1]) - 1;
  const dia = Number(parts[2]);
  if (mes < 0 || mes > 11 || Number.isNaN(dia)) return fecha;
  return `${dia} ${meses[mes]} ${anio}`;
}
