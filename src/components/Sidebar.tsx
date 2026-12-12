import React from 'react';
import {
  BarChart3,
  CheckSquare,
  Download,
  FolderOpen,
  History,
} from 'lucide-react';
import { APP_MEDIA } from '../assets/media';
import { Banco, ScreenId } from '../types';
import { SafeImage } from './SafeImage';

interface SidebarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  bancos: Banco[];
  selectedBancoId: number | null;
  onSelectBanco: (bancoId: number) => void;
  storageInfo: string;
}

const NAV_ITEMS: Array<{
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'inicio', label: 'Inicio e importar', icon: FolderOpen },
  { id: 'auditoria', label: 'Auditoría', icon: CheckSquare },
  { id: 'resultados', label: 'Resultados', icon: BarChart3 },
  { id: 'registros', label: 'Registros', icon: History },
  { id: 'exportar', label: 'Exportar y respaldo', icon: Download },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  onSelectScreen,
  bancos,
  selectedBancoId,
  onSelectBanco,
  storageInfo,
}) => {
  return (
    <aside className="no-print w-64 shrink-0 bg-[#142947] text-slate-100 flex flex-col border-r border-[#0F2038] select-none">
      {/* Marca institucional */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white overflow-hidden shrink-0 border border-white/20">
            <SafeImage
              src={APP_MEDIA.appIcon}
              alt="Ícono oficial de ExamenJusto"
              fallbackTitle="EJ"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-[17px] leading-tight tracking-tight text-white whitespace-nowrap">
              ExamenJusto
            </div>
            <div className="text-[12px] text-slate-300/85 truncate">
              Auditoría de reactivos
            </div>
          </div>
        </div>
      </div>

      {/* Selector rápido de banco activo */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10">
        <label
          htmlFor="sidebar-bank-select"
          className="block text-[12px] font-medium text-slate-300 mb-1.5"
        >
          Banco activo
        </label>
        {bancos.length > 0 ? (
          <select
            id="sidebar-bank-select"
            value={selectedBancoId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              if (id) onSelectBanco(id);
            }}
            className="w-full rounded-md bg-white/10 border border-white/15 px-2.5 py-2 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-sky-300/60 cursor-pointer"
          >
            {bancos.map((b) => (
              <option key={b.id} value={b.id} className="bg-[#142947] text-white">
                {b.nombre}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-[12px] text-slate-400">
            Sin bancos guardados todavía
          </p>
        )}
      </div>

      {/* Navegación principal */}
      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectScreen(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors whitespace-nowrap text-left cursor-pointer ${
                isActive
                  ? 'bg-white text-[#142947]'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#142947]' : 'text-slate-300'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Pie informativo local */}
      <div className="px-5 py-4 border-t border-white/10 text-[12px] text-slate-300/80 space-y-1">
        <div className="font-medium text-slate-200">Trabajo 100% local</div>
        <p className="leading-snug text-slate-300/75 break-words" title={storageInfo}>
          Tus exámenes y resultados permanecen únicamente en este equipo (SQLite).
        </p>
      </div>
    </aside>
  );
};
