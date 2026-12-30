import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  FileText,
  Loader2,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import {
  BRAND_SEGMENTS,
  CHANNEL_TYPES,
  type Brand,
} from '../../types/indemnity';
import { maskCnpj } from '../../utils/storage';
import { useModalA11y } from '../../hooks/useModalA11y';

const SLA_PRESETS = [7, 10, 15, 20, 30, 45];

interface CnpjLookupInfo {
  razaoSocial: string;
  nomeFantasia: string;
  cidadeUf: string;
  situacao: string;
}

function maskPhoneBR(value: string): string {
  const digits = (value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function normalizeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (!trimmed.includes(' ') && trimmed.includes('.')) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

interface BrandFormModalProps {
  isOpen: boolean;
  editingBrand: Brand | null;
  existingBrands?: Brand[];
  onClose: () => void;
  onSubmit: (payload: Omit<Brand, 'id'>, editingId: string | null) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const BrandFormModal: React.FC<BrandFormModalProps> = ({
  isOpen,
  editingBrand,
  existingBrands = [],
  onClose,
  onSubmit,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [setaCode, setSetaCode] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [segment, setSegment] = useState<string>(BRAND_SEGMENTS[0]);
  const [slaDays, setSlaDays] = useState<number>(15);
  const [channelType, setChannelType] = useState<string>(CHANNEL_TYPES[0]);
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [repName, setRepName] = useState('');
  const [repPhone, setRepPhone] = useState('');
  const [brandNotes, setBrandNotes] = useState('');
  const [isLookingUpCnpj, setIsLookingUpCnpj] = useState(false);
  const [cnpjLookupInfo, setCnpjLookupInfo] = useState<CnpjLookupInfo | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCnpjLookupInfo(null);
    setIsLookingUpCnpj(false);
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
      setRepName(editingBrand.repName || '');
      setRepPhone(editingBrand.repPhone || '');
      setBrandNotes(editingBrand.brandNotes || '');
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
      setRepName('');
      setRepPhone('');
      setBrandNotes('');
    }
  }, [isOpen, editingBrand]);

  const duplicateWarning = useMemo(() => {
    const cleanName = name.trim().toLowerCase();
    const cleanCnpj = cnpj.replace(/\D/g, '');
    const conflict = existingBrands.find((b) => {
      if (editingBrand && b.id === editingBrand.id) return false;
      const sameName = Boolean(cleanName) && b.name.trim().toLowerCase() === cleanName;
      const sameCnpj =
        cleanCnpj.length === 14 && (b.cnpj || '').replace(/\D/g, '') === cleanCnpj;
      return sameName || sameCnpj;
    });
    if (!conflict) return '';
    return `Já existe uma marca cadastrada semelhante: "${conflict.name}"${conflict.cnpj ? ` (${conflict.cnpj})` : ''}.`;
  }, [existingBrands, editingBrand, name, cnpj]);

  const cnpjDigitsCount = cnpj.replace(/\D/g, '').length;
  const expectsWhatsapp = channelType.includes('WhatsApp');
  const expectsEmail = channelType.includes('E-mail');
  const expectsWebsite = channelType.includes('Site');

  if (!isOpen) return null;

  const handleLookupCnpj = async () => {
    const digits = cnpj.replace(/\D/g, '');
    if (!/^\d{14}$/.test(digits)) {
      onNotify('Informe os 14 dígitos do CNPJ antes de consultar.', 'warning');
      return;
    }

    setIsLookingUpCnpj(true);
    setCnpjLookupInfo(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (res.status === 404) {
        onNotify('CNPJ não encontrado na base pública da Receita.', 'warning');
        return;
      }
      if (!res.ok) {
        onNotify('Não foi possível consultar o CNPJ agora. Tente novamente.', 'warning');
        return;
      }

      const data = (await res.json()) as Record<string, unknown>;
      const razaoSocial = String(data.razao_social || '').trim();
      const nomeFantasia = String(data.nome_fantasia || '').trim();
      const municipio = String(data.municipio || '').trim();
      const uf = String(data.uf || '').trim();
      const situacao = String(data.descricao_situacao_cadastral || '').trim();
      const apiEmail = String(data.email || '').trim().toLowerCase();
      const apiPhone = String(data.ddd_telefone_1 || '').replace(/\D/g, '');

      const info: CnpjLookupInfo = {
        razaoSocial,
        nomeFantasia,
        cidadeUf: [municipio, uf].filter(Boolean).join(' / '),
        situacao,
      };
      setCnpjLookupInfo(info);

      if (!name.trim() && (nomeFantasia || razaoSocial)) {
        setName((nomeFantasia || razaoSocial).slice(0, 100));
      }
      if (!email.trim() && apiEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(apiEmail)) {
        setEmail(apiEmail.slice(0, 160));
      }
      if (!whatsapp.trim() && apiPhone.length >= 10) {
        setWhatsapp(maskPhoneBR(apiPhone));
      }

      onNotify(
        `CNPJ consultado: ${nomeFantasia || razaoSocial || digits}!`,
        'success'
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        onNotify('A consulta do CNPJ demorou demais. Verifique sua conexão.', 'warning');
      } else {
        onNotify('Falha ao consultar CNPJ. Confira sua internet e tente novamente.', 'warning');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLookingUpCnpj(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Por favor, informe o nome da marca de calçados.', 'warning');
      return;
    }
    if (cnpjDigitsCount > 0 && cnpjDigitsCount < 14) {
      onNotify('CNPJ incompleto: informe os 14 dígitos ou deixe em branco.', 'warning');
      return;
    }
    const cleanEmail = email.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('Informe um endereço de e-mail válido.', 'warning');
      return;
    }
    onSubmit(
      {
        name: name.trim().slice(0, 100),
        setaCode: setaCode.trim().toUpperCase().slice(0, 40),
        cnpj: cnpj.trim().slice(0, 32),
        segment: segment.slice(0, 80),
        slaDays: Math.min(365, Math.max(1, slaDays || 15)),
        channelType: channelType.slice(0, 60),
        whatsapp: whatsapp.trim().slice(0, 40),
        email: cleanEmail.slice(0, 160),
        website: normalizeWebsiteUrl(website).slice(0, 240),
        repName: repName.trim().slice(0, 100),
        repPhone: repPhone.trim().slice(0, 40),
        brandNotes: brandNotes.trim().slice(0, 600),
      },
      editingBrand ? editingBrand.id : null
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={editingBrand ? 'Editar marca de calçados' : 'Cadastrar marca de calçados'}
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-xl p-6 sm:p-7 my-auto space-y-5 outline-none"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-lg font-bold">
              {editingBrand
                ? 'Editar Marca de Calçados'
                : 'Cadastrar Marca de Calçados'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Consulte CNPJ automaticamente, configure SLA, representante e regras da fábrica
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
          {duplicateWarning && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-500/12 border border-amber-400/35 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>{duplicateWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Nome da Marca *
              </label>
              <input
                type="text"
                autoFocus
                maxLength={100}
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
                maxLength={40}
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
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={18}
                  value={cnpj}
                  onChange={(e) => {
                    setCnpj(maskCnpj(e.target.value));
                    if (cnpjLookupInfo) setCnpjLookupInfo(null);
                  }}
                  placeholder="00.000.000/0000-00"
                  className="glass-input flex-1 min-w-0 px-3 py-2.5 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => void handleLookupCnpj()}
                  disabled={cnpjDigitsCount !== 14 || isLookingUpCnpj}
                  title="Consultar dados do CNPJ na Receita (BrasilAPI)"
                  className="apple-btn-secondary px-3 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {isLookingUpCnpj ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden xs:inline">Buscar</span>
                </button>
              </div>
              {cnpjDigitsCount > 0 && cnpjDigitsCount < 14 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
                  {cnpjDigitsCount}/14 dígitos informados
                </p>
              )}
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

          {cnpjLookupInfo && (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold text-emerald-800 dark:text-emerald-200 truncate">
                  {cnpjLookupInfo.razaoSocial || cnpjLookupInfo.nomeFantasia}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {[
                    cnpjLookupInfo.cidadeUf,
                    cnpjLookupInfo.situacao ? `Situação: ${cnpjLookupInfo.situacao}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {name.trim() &&
                  cnpjLookupInfo.nomeFantasia &&
                  name.trim().toLowerCase() !== cnpjLookupInfo.nomeFantasia.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => setName(cnpjLookupInfo.nomeFantasia.slice(0, 100))}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline mt-0.5"
                    >
                      Usar nome fantasia: {cnpjLookupInfo.nomeFantasia}
                    </button>
                  )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Prazo SLA Acordado (dias úteis)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={slaDays}
                onChange={(e) => setSlaDays(parseInt(e.target.value, 10) || 15)}
                className="glass-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {SLA_PRESETS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setSlaDays(days)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums border transition ${
                      slaDays === days
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-slate-900/5 dark:bg-white/5 border-slate-300/40 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-sky-500/10'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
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
                  WhatsApp SAC {expectsWhatsapp ? '(Recomendado)' : ''}
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(maskPhoneBR(e.target.value))}
                  placeholder="Ex: (51) 99999-0000"
                  className={`glass-input w-full px-3 py-2 text-xs sm:text-sm tabular-nums ${
                    expectsWhatsapp && !whatsapp.trim()
                      ? 'ring-1 ring-sky-400/60'
                      : ''
                  }`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  E-mail de Indenizações / SAC {expectsEmail ? '(Recomendado)' : ''}
                </label>
                <input
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sac.indenizacao@marca.com.br"
                  className={`glass-input w-full px-3 py-2 text-xs sm:text-sm ${
                    expectsEmail && !email.trim() ? 'ring-1 ring-sky-400/60' : ''
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">
                Site / Portal da Fabricante {expectsWebsite ? '(Recomendado)' : '(URL ou instrução)'}
              </label>
              <input
                type="text"
                maxLength={240}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Ex: portalb2b.fabricante.com.br"
                className={`glass-input w-full px-3 py-2 text-xs sm:text-sm ${
                  expectsWebsite && !website.trim() ? 'ring-1 ring-sky-400/60' : ''
                }`}
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2">
              <UserRound className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <h4 className="text-xs font-bold">Representante Comercial &amp; Regras da Marca</h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Nome do Representante
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  placeholder="Ex: João Silva (Região BA)"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  WhatsApp do Representante
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={repPhone}
                  onChange={(e) => setRepPhone(maskPhoneBR(e.target.value))}
                  placeholder="Ex: (71) 99999-0000"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Regras / Observações da Marca</span>
                </label>
                <span className="text-[10px] text-slate-500 tabular-nums">
                  {brandNotes.length}/600
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={600}
                value={brandNotes}
                onChange={(e) => setBrandNotes(e.target.value)}
                placeholder="Ex: Exige foto da palmilha e etiqueta; prazo de 5 dias para emitir NFD."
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
              {editingBrand ? 'Atualizar Marca' : 'Salvar Marca'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
