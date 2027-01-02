import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useModalA11y } from '../../hooks/useModalA11y';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ['/'], label: 'Focar busca no Painel Geral' },
  { keys: ['N'], label: 'Nova tratativa de indenização' },
  { keys: ['M'], label: 'Cadastrar nova marca' },
  { keys: ['V'], label: 'Alternar Grade / Tabela / Kanban no Painel' },
  { keys: ['↑', '↓', 'J', 'K'], label: 'Anterior / próxima tratativa no painel de detalhes' },
  { keys: ['T'], label: 'Alternar tema Claro / Escuro' },
  { keys: ['1', '2', '3', '4'], label: 'Trocar aba (Painel, Aprovadas, Marcas, Relatório)' },
  { keys: ['?'], label: 'Abrir / fechar esta lista de atalhos' },
  { keys: ['Esc'], label: 'Fechar a janela ativa no topo' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Atalhos de teclado"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4 outline-none"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Keyboard className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold">Atalhos de Teclado</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mais velocidade para operar no computador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar atalhos"
            className="p-2 rounded-full hover:bg-slate-500/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="space-y-2.5 text-xs">
          {SHORTCUTS.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-300/25 dark:border-white/5 last:border-b-0"
            >
              <span className="text-slate-700 dark:text-slate-200">{item.label}</span>
              <span className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded-lg bg-slate-900/8 dark:bg-white/10 border border-slate-300/50 dark:border-white/15 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100"
                  >
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>

        <div className="pt-2 text-right">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-4 py-1.5 text-xs font-semibold"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
};
