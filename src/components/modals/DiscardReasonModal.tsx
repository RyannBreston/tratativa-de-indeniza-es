import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useModalA11y } from '../../hooks/useModalA11y';

interface DiscardReasonModalProps {
  isOpen: boolean;
  title?: string;
  count?: number;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const DiscardReasonModal: React.FC<DiscardReasonModalProps> = ({
  isOpen,
  title,
  count = 1,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setReason('');
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = reason.trim();
    if (cleaned.length < 3) {
      setError('Informe o motivo do descarte (mínimo 3 caracteres).');
      return;
    }
    onConfirm(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Motivo do Descarte'}
        tabIndex={-1}
        className="liquid-glass w-full max-w-md p-6 space-y-4 view-animate outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-500/15 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Trash2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                {title || 'Motivo do Descarte'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {count > 1
                  ? `Obrigatório para marcar ${count} tratativa(s) como Descarte`
                  : 'Obrigatório para registrar a baixa no histórico'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 rounded-full hover:bg-slate-500/10 transition shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="discardReasonField"
              className="block text-xs font-semibold mb-1.5"
            >
              Descreva o motivo do descarte *
            </label>
            <textarea
              id="discardReasonField"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              rows={3}
              maxLength={200}
              placeholder="Ex: Descarte autorizado pela fábrica, avaria irreparável, fora da garantia..."
              className="glass-input w-full px-3.5 py-2.5 text-sm resize-none"
              autoFocus
            />
            {error && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-1">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary px-4 py-2 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-bold transition"
            >
              Confirmar Descarte
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
