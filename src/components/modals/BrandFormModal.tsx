import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BRAND_SEGMENTS,
  CHANNEL_TYPES,
  type Brand,
} from '../../types/indemnity';
import { maskCnpj } from '../../utils/storage';

interface BrandFormModalProps {
  isOpen: boolean;
  editingBrand: Brand | null;
  onClose: () => void;
  onSubmit: (payload: Omit<Brand, 'id'>, editingId: string | null) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const BrandFormModal: React.FC<BrandFormModalProps> = ({
  isOpen,
  editingBrand,
  onClose,
  onSubmit,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const [setaCode, setSetaCode] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [segment, setSegment] = useState<string>(BRAND_SEGMENTS[0]);
  const [slaDays, setSlaDays] = useState<number>(15);
  const [channelType, setChannelType] = useState<string>(CHANNEL_TYPES[0]);
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingBrand) {
      setName(editingBrand.name || '');
      setSetaCode(editingBrand.setaCode || '');
      setCnpj(editingBrand.cnpj || '');
      setSegment(editingBrand.segment || BRAND_SEGMENTS[0]);
      setSlaDays(editingBrand.slaDays || 15);
      setChannelType(editingBrand.channelType || CHANNEL_TYPES[0]);
      setWhatsapp(editingBrand.whatsapp || '');
      setEmail(editingBrand.email || '');
      setWebsite(editingBrand.website || '');
    } else {
      setName('');
      setSetaCode('');
      setCnpj('');
      setSegment(BRAND_SEGMENTS[0]);
      setSlaDays(15);
      setChannelType(CHANNEL_TYPES[0]);
      setWhatsapp('');
      setEmail('');
      setWebsite('');
    }
  }, [isOpen, editingBrand]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Por favor, informe o nome da marca de calçados.', 'warning');
      return;
    }
    onSubmit(
      {
        name: name.trim(),
        setaCode: setaCode.trim().toUpperCase(),
        cnpj: cnpj.trim(),
        segment,
        slaDays: Math.max(1, slaDays || 15),
        channelType,
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        website: website.trim(),
      },
      editingBrand ? editingBrand.id : null
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md overflow-y-auto"
    >
      <div className="liquid-glass-modal modal-panel-animate w-full max-w-lg p-6 sm:p-7 my-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-lg font-bold">
              {editingBrand
                ? 'Editar Marca de Calçados'
                : 'Cadastrar Marca de Calçados'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure CNPJ, Código SETA e o caminho oficial da tratativa
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 rounded-full hover:bg-slate-500/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Nome da Marca *
              </label>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Ramarim, Beira Rio, Olympikus"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Cód. SETA Marca
              </label>
              <input
                type="text"
                value={setaCode}
                onChange={(e) => setSetaCode(e.target.value.toUpperCase())}
                placeholder="Ex: F-0142"
                className="glass-input w-full px-3.5 py-2.5 text-sm font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                CNPJ da Fabricante
              </label>
              <input
                type="text"
                maxLength={18}
                value={cnpj}
                onChange={(e) => setCnpj(maskCnpj(e.target.value))}
                placeholder="00.000.000/0000-00"
                className="glass-input w-full px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Segmento Calçadista
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {BRAND_SEGMENTS.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Prazo SLA Acordado (dias úteis)
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={slaDays}
                onChange={(e) => setSlaDays(parseInt(e.target.value, 10) || 15)}
                className="glass-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Canal Principal da Tratativa *
              </label>
              <select
                value={channelType}
                onChange={(e) => setChannelType(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {CHANNEL_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-sky-500/8 border border-sky-400/25 space-y-3">
            <div>
              <h4 className="text-xs font-bold text-sky-700 dark:text-sky-300">
                Registro do Caminho da Tratativa
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Informe os contatos ou endereço do portal B2B por onde a marca atende
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  WhatsApp SAC / Representante
                </label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="Ex: (51) 99999-0000"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  E-mail de Indenizações / SAC
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sac.indenizacao@marca.com.br"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">
                Site / Portal da Fabricante (URL ou instrução)
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Ex: https://portalb2b.fabricante.com.br"
                className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-300/40 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary px-4 py-2 text-xs sm:text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="apple-btn-primary px-5 py-2 text-xs sm:text-sm font-semibold"
            >
              Salvar Marca
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
