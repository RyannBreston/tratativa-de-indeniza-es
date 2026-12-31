export type TabId = 'dashboard' | 'approved' | 'brands' | 'report';
export type ViewMode = 'grid' | 'kanban' | 'table';
export type ThemeMode = 'light' | 'dark';

export type ClaimOriginType = 'Estoque / Loja' | 'Cliente / Garantia';
export type ClaimStatus =
  | 'Em Análise'
  | 'Aprovada'
  | 'Pendente'
  | 'Paga / Creditada'
  | 'Recusada'
  | 'Descarte';

export type PaymentMethod =
  | 'Aguardando definição'
  | 'Abatimento em duplicatas pago'
  | 'Desconto no próximo pedido'
  | 'Pago em PIX';

export type PhysicalStatus =
  | 'Aguardando tratativa'
  | 'Aguardando coleta na loja'
  | 'Enviado via transportadora / Correios'
  | 'Coletado pelo representante'
  | 'Descarte autorizado pela fábrica'
  | 'Devolvido ao cliente';

export interface ClaimPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export interface NfdFile {
  name: string;
  type: string;
  dataUrl: string;
}

export interface TimelineEntry {
  at: string;
  text: string;
}

export interface Brand {
  id: string;
  name: string;
  setaCode: string;
  cnpj: string;
  segment: string;
  slaDays: number;
  channelType: string;
  whatsapp: string;
  email: string;
  website: string;
  repName?: string;
  repPhone?: string;
  brandNotes?: string;
}

export interface Claim {
  id: string;
  protocol: string;
  originType: ClaimOriginType;
  storeName: string;
  requester: string;
  customerName: string;
  customerPhone: string;
  saleDate: string;
  brandId: string;
  setaCode: string;
  product: string;
  shoeSize: string;
  pairsCount: number;
  unitValue: number;
  value: number;
  originNfe: string;
  date: string;
  status: ClaimStatus;
  physicalStatus: PhysicalStatus | string;
  trackingCode: string;
  reason: string;
  paymentMethod: PaymentMethod | string;
  paymentRef: string;
  nfdNumber: string;
  nfdFile: NfdFile | null;
  paymentFile?: NfdFile | null;
  notes: string;
  photos: ClaimPhoto[];
  timeline: TimelineEntry[];
  updatedByName?: string;
  deleteRequested?: boolean;
  deleteRequestReason?: string;
  deleteRequestedByUid?: string;
  deleteRequestedByName?: string;
  deleteRequestedAt?: string;
}

export interface CreditUsage {
  id: string;
  brandId: string;
  amount: number;
  date: string;
  ref: string;
}

export interface DevProfile {
  githubUser: string;
  repoName: string;
  branchName: string;
  devTitle: string;
}

export interface TeamMember {
  uid: string;
  teamId: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  role: 'owner' | 'admin' | 'member';
  allowedStores?: string[];
}

export interface TeamInfo {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  stores: string[];
}

export type WorkspaceTarget =
  | { kind: 'personal'; uid: string }
  | { kind: 'team'; teamId: string; uid: string };

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  storeName: string;
  roleTitle: string;
  theme: ThemeMode;
  stores: string[];
  activeTeamId?: string;
}

export interface AppPersistedState {
  brands: Brand[];
  claims: Claim[];
  stores: string[];
  creditUsages: CreditUsage[];
  theme: ThemeMode;
  devProfile?: DevProfile;
  updatedAt?: string;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

export const DEFECT_REASONS = [
  'Descolamento de solado',
  'Costura rompida / descosturado',
  'Descascamento do cabedal / material',
  'Defeito de palmilha / acabamento',
  'Par trocado / numeração divergente',
  'Mancha / falha de tingimento',
  'Quebra de salto / fivela / zíper',
  'Avaria no transporte',
  'Acabamento mal feito',
  'Bordado',
  'Cortes e rasgos',
  'Costura aberta',
  'Danos no elástico',
  'Danos nos enfeites',
  'Diferença de cor',
  'Faz barulho ao andar',
  'Forro geral',
  'Hidrólise',
  'Mau cheiro no calçado',
  'Números trocados',
  'Palmilha amarela/desbotada',
  'Palmilha descolada',
  'Pintura sola/salto',
  'Ponto celeiro',
  'Prego/grampo/ondulação',
  'Problema de calce',
  'Qualidade material cabedal',
  'Referência trocada',
  'Salto mal pregado',
  'Salto quebrado',
  'Sapato pesado',
] as const;

export const CLAIM_STATUSES: ClaimStatus[] = [
  'Em Análise',
  'Aprovada',
  'Pendente',
  'Paga / Creditada',
  'Recusada',
  'Descarte',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Aguardando definição',
  'Abatimento em duplicatas pago',
  'Desconto no próximo pedido',
  'Pago em PIX',
];

export const PHYSICAL_STATUSES: PhysicalStatus[] = [
  'Aguardando tratativa',
  'Aguardando coleta na loja',
  'Enviado via transportadora / Correios',
  'Coletado pelo representante',
  'Descarte autorizado pela fábrica',
  'Devolvido ao cliente',
];

export const BRAND_SEGMENTS = [
  'Calçados Femininos',
  'Calçados Masculinos',
  'Tênis & Esportivo',
  'Calçados Infantis',
  'Linha Conforto / Ortopédico',
  'Chinelos & Sandálias',
] as const;

export const CHANNEL_TYPES = [
  'WhatsApp',
  'E-mail',
  'Site da Fabricante',
  'WhatsApp + E-mail',
  'WhatsApp + Site da Fabricante',
  'E-mail + Site da Fabricante',
] as const;
