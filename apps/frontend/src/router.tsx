import type { ReactElement } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { VerifyEmailPendingPage } from '@/features/auth/pages/VerifyEmailPendingPage';
import { VerifyEmailSuccessPage } from '@/features/auth/pages/VerifyEmailSuccessPage';
import { InvitationPage } from '@/features/auth/pages/InvitationPage';
import { NotFoundPage } from '@/features/auth/pages/NotFoundPage';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PlatformAdminRoute } from '@/components/PlatformAdminRoute';
import { RequirePasswordChange } from '@/components/RequirePasswordChange';
import { ImpersonationBanner } from '@/components/ImpersonationBanner';
import { ChangePasswordPage } from '@/features/auth/pages/ChangePasswordPage';
import { AdminPage } from '@/features/admin/pages/AdminPage';
import { AppShell } from '@/components/layout/AppShell';
import { AccessRoute } from '@/features/access/AccessRoute';
import { FEATURES, HOME_PATH, isPathEnabled } from '@/config/features';
import { HomeRoute } from '@/pages/HomeRoute';
import { RootRoute } from '@/features/landing/RootRoute';
import { CategoriasPage } from '@/pages/CategoriasPage';
import { ServicosPage } from '@/pages/ServicosPage';
import { PacotesPage } from '@/pages/PacotesPage';
import { ProdutosPage } from '@/pages/ProdutosPage';
import { ComissoesPage } from '@/pages/ComissoesPage';
import { ClientesPage } from '@/pages/ClientesPage';
import { ClienteDetailPage } from '@/pages/ClienteDetailPage';
import { ClienteEditPage } from '@/pages/ClienteEditPage';
import { ClienteNovoPage } from '@/pages/ClienteNovoPage';
import { ProfissionaisPage } from '@/pages/ProfissionaisPage';
import { PerfisAcessoPage } from '@/features/access/pages/PerfisAcessoPage';
// Phase 3 — Operations
import { SchedulePage } from '@/features/operations/pages/SchedulePage';
import { ComandaPage } from '@/features/operations/pages/ComandaPage';
import { ComandaListPage } from '@/features/operations/pages/ComandaListPage';
import { FinanceiroPage } from '@/features/operations/pages/FinanceiroPage';
import { DespesasFixasPage } from '@/features/operations/pages/DespesasFixasPage';
import { PrevisaoPage } from '@/features/operations/pages/PrevisaoPage';
import { ComissoesCalculadasPage } from '@/features/operations/pages/ComissoesCalculadasPage';
// Phase 4 — Bridal / Contracts
import { BridalGroupsPage } from '@/features/bridal/pages/BridalGroupsPage';
import { BridalGroupDetailPage } from '@/features/bridal/pages/BridalGroupDetailPage';
import { ContractsPage } from '@/features/bridal/pages/ContractsPage';
import { ContractDetailPage } from '@/features/bridal/pages/ContractDetailPage';
import { ContractAcceptPage } from '@/features/bridal/public/ContractAcceptPage';
// Fase 14 — Clínica de estética
import { ProntuariosPage } from '@/features/clinic/pages/ProntuariosPage';
import { AnamnesesPage } from '@/features/clinic/pages/AnamnesesPage';
import { AnamneseModelosPage } from '@/features/clinic/pages/AnamneseModelosPage';
import { CommercialDashboardPage } from '@/features/commercial/pages/CommercialDashboardPage';
import { LeadsPage } from '@/features/commercial/pages/LeadsPage';
import { LeadDetailPage } from '@/features/commercial/pages/LeadDetailPage';
import { PipelinePage } from '@/features/commercial/pages/PipelinePage';
import { RemindersPage } from '@/features/commercial/pages/RemindersPage';
import { ReportsPage } from '@/features/commercial/pages/ReportsPage';
import { CommercialSettingsPage } from '@/features/commercial/pages/CommercialSettingsPage';
import { WhatsAppExtensionPage } from '@/features/commercial/pages/WhatsAppExtensionPage';
import { PublicLeadFormPage } from '@/features/commercial/public/PublicLeadFormPage';
// Phase 5 — Communication
import { CampaignsPlaceholder } from '@/features/communication/pages/CampaignsPlaceholder';
// Sub-páginas financeiras
import {
  FinanceiroCaixaPage,
  PagamentoProfissionaisPage,
  FluxoFinanceiroPage,
  DespesasPage,
  ClientesDebitoPage,
  MotivosDescontoPage,
  ContasFinanceirasPage,
  ExportacaoLancamentosPage,
  LancamentoAntecipacaoPage,
} from '@/features/operations/pages/FinancialSubPages';
import { CreditoClientePage } from '@/features/operations/pages/CreditoClientePage';
import { ConfiguracoesPage } from '@/pages/ConfiguracoesPage';
import { RelatoriosPage } from '@/pages/RelatoriosPage';

/**
 * Application route table.
 *
 * Auth pages implemented in Phase 1 Plan 06 (frontend-auth-pages).
 * AppShell + Phase 2 routes implemented in Phase 2 Plan 02 (frontend-appshell).
 *
 * As rotas protegidas passam por `isPathEnabled` (src/config/features.ts):
 * tudo que ainda é mockup fica fora da tabela e cai no 404, sem sumir do
 * repositório. Ligar a flag devolve a rota — veja .planning/ROADMAP-MOCKS.md.
 *
 * Route structure:
 *   Public routes (no AppShell):
 *     /                         — Landing para visitante; logado/app/PWA → HOME_PATH
 *     /login                    — Login screen
 *     /verificar-email          — Email verification pending
 *     /verificar-email/sucesso  — Email verified success
 *     /convite/:token           — Member invitation acceptance
 *     /aceite/:orgId/:token     — Aceite público de contrato (sem login, noindex)
 *     /recuperar-senha          — Password recovery (deferred — shows NotFoundPage)
 *     *                         — 404 NotFound
 *
 *   Protected routes (inside AppShell, require auth) — no ar hoje:
 *     /agenda                   — Agenda (appointments reais)
 *     /catalogo/categorias      — Categorias list
 *     /catalogo/servicos        — Serviços list
 *     /catalogo/pacotes         — Pacotes list
 *     /catalogo/produtos        — Produtos list
 *     /catalogo/comissoes       — Regras de comissão
 *     /clientes                 — Clientes list
 *     /clientes/novo            — Novo cliente form
 *     /clientes/:id             — Cliente detail
 *     /clientes/:id/editar      — Cliente edit
 *     /clinica/prontuarios      — Prontuários (módulo prontuario)
 *     /clinica/anamneses        — Fichas de anamnese (módulo anamnese)
 *     /clinica/anamnese/modelos — Modelos de anamnese (módulo anamnese)
 *     /profissionais            — Equipe (allMembers + convites pendentes)
 *     /dashboard                — redireciona para a home vigente
 */

interface GatedRoute {
  path: string;
  element: ReactElement;
  /** Itens de acesso (fase 10): basta um ligado para abrir a rota. Sem campo = sempre aberta. */
  access?: readonly string[];
}

/** Itens do módulo Financeiro (fase 13): sub-páginas de relatório abrem com qualquer um deles. */
const FINANCEIRO_ITEMS = ['fin-controle', 'fin-previsao', 'fin-despesas-fixas', 'fin-credito'];

/**
 * Tabela completa; o filtro abaixo decide o que vai ao ar. Exportada para o teste da fase 13
 * (toda rota de módulo fica sob AccessRoute com itens do próprio módulo).
 */
export const PROTECTED_ROUTES: GatedRoute[] = [
  { path: '/dashboard',             element: <HomeRoute /> },
  { path: '/catalogo/categorias', access: ['categorias'], element: <CategoriasPage /> },
  { path: '/catalogo/servicos', access: ['servicos-todos'], element: <ServicosPage /> },
  { path: '/catalogo/pacotes', access: ['pacotes-todos'], element: <PacotesPage /> },
  { path: '/catalogo/produtos', access: ['produtos-todos'], element: <ProdutosPage /> },
  { path: '/catalogo/comissoes', access: ['fin-regras-comissao'], element: <ComissoesPage /> },
  { path: '/clientes', access: ['clientes-todos'], element: <ClientesPage /> },
  { path: '/clientes/novo', access: ['clientes-todos'], element: <ClienteNovoPage /> },
  { path: '/clientes/:id', access: ['clientes-todos'], element: <ClienteDetailPage /> },
  { path: '/clientes/:id/editar', access: ['clientes-todos'], element: <ClienteEditPage /> },
  { path: '/profissionais/perfis', access: ['profissionais-perfis'], element: <PerfisAcessoPage /> },
  { path: '/profissionais', access: ['profissionais-todos'], element: <ProfissionaisPage /> },
  { path: '/agenda', access: ['agenda'], element: <SchedulePage /> },
  { path: '/comanda', access: ['fin-comandas'], element: <ComandaListPage /> },
  { path: '/comanda/:id', access: ['fin-comandas'], element: <ComandaPage /> },
  { path: '/financeiro', access: ['fin-controle'], element: <FinanceiroPage /> },
  { path: '/financeiro/comissoes', access: ['fin-comissoes'], element: <ComissoesCalculadasPage /> },
  { path: '/financeiro/despesas-fixas', access: ['fin-despesas-fixas'], element: <DespesasFixasPage /> },
  { path: '/financeiro/previsao', access: ['fin-previsao'], element: <PrevisaoPage /> },
  { path: '/financeiro/caixa', access: ['fin-comandas'], element: <FinanceiroCaixaPage /> },
  {
    path: '/financeiro/pagamento-profissionais',
    access: ['fin-comissoes'],
    element: <PagamentoProfissionaisPage />,
  },
  { path: '/financeiro/fluxo', access: FINANCEIRO_ITEMS, element: <FluxoFinanceiroPage /> },
  { path: '/financeiro/despesas', access: FINANCEIRO_ITEMS, element: <DespesasPage /> },
  { path: '/financeiro/clientes-debito', access: FINANCEIRO_ITEMS, element: <ClientesDebitoPage /> },
  { path: '/financeiro/credito-cliente', access: ['fin-credito'], element: <CreditoClientePage /> },
  { path: '/financeiro/contas', access: FINANCEIRO_ITEMS, element: <ContasFinanceirasPage /> },
  {
    path: '/financeiro/exportacao',
    access: FINANCEIRO_ITEMS,
    element: <ExportacaoLancamentosPage />,
  },
  {
    path: '/financeiro/antecipacao',
    access: FINANCEIRO_ITEMS,
    element: <LancamentoAntecipacaoPage />,
  },
  {
    path: '/financeiro/motivos-desconto',
    access: ['fin-comandas'],
    element: <MotivosDescontoPage />,
  },
  { path: '/configuracoes',                      element: <ConfiguracoesPage /> },
  { path: '/configuracoes/sistema',              element: <ConfiguracoesPage /> },
  { path: '/configuracoes/adicionais',           element: <ConfiguracoesPage /> },
  { path: '/relatorios',                         element: <RelatoriosPage /> },
  { path: '/noivas', access: ['noivas'], element: <BridalGroupsPage /> },
  { path: '/noivas/:id', access: ['noivas'], element: <BridalGroupDetailPage /> },
  { path: '/contratos', access: ['contratos'], element: <ContractsPage /> },
  { path: '/contratos/:id', access: ['contratos'], element: <ContractDetailPage /> },
  { path: '/clinica/prontuarios', access: ['prontuario'], element: <ProntuariosPage /> },
  { path: '/clinica/anamneses', access: ['anamnese-fichas'], element: <AnamnesesPage /> },
  {
    path: '/clinica/anamnese/modelos',
    access: ['anamnese-modelos'],
    element: <AnamneseModelosPage />,
  },
  { path: '/campanhas',             element: <CampaignsPlaceholder /> },
  { path: '/comercial', access: ['comercial-painel'], element: <CommercialDashboardPage /> },
  { path: '/comercial/leads', access: ['comercial-leads'], element: <LeadsPage /> },
  { path: '/comercial/leads/:id', access: ['comercial-leads', 'comercial-pipeline'], element: <LeadDetailPage /> },
  { path: '/comercial/pipeline', access: ['comercial-pipeline'], element: <PipelinePage /> },
  { path: '/comercial/lembretes', access: ['comercial-lembretes'], element: <RemindersPage /> },
  { path: '/comercial/relatorios', access: ['comercial-relatorios'], element: <ReportsPage /> },
  { path: '/comercial/whatsapp', access: ['comercial-leads', 'comercial-pipeline'], element: <WhatsAppExtensionPage /> },
  { path: '/comercial/configuracoes', access: ['comercial-config'], element: <CommercialSettingsPage /> },
];

const enabledRoutes: RouteObject[] = PROTECTED_ROUTES.filter((r) =>
  isPathEnabled(r.path),
).map(({ path, element, access }) => ({
  path,
  element: access ? <AccessRoute items={access}>{element}</AccessRoute> : element,
}));

// Enquanto a home não existe, /dashboard segue resolvendo: várias telas
// (login, troca de senha, aceite de convite, logo do header) navegam para lá.
if (!FEATURES.dashboard) {
  enabledRoutes.push({
    path: '/dashboard',
    element: <Navigate to={HOME_PATH} replace />,
  });
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRoute />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/verificar-email',
    element: <VerifyEmailPendingPage />,
  },
  {
    path: '/verificar-email/sucesso',
    element: <VerifyEmailSuccessPage />,
  },
  {
    // Área de plataforma: cadastro e acompanhamento dos clientes. Fora do
    // AppShell, porque um platform admin não pertence a organização nenhuma.
    path: '/admin',
    element: (
      <PlatformAdminRoute>
        <RequirePasswordChange>
          <AdminPage />
        </RequirePasswordChange>
      </PlatformAdminRoute>
    ),
  },
  {
    // Senha temporária: o usuário fica preso aqui até definir a dele.
    path: '/trocar-senha',
    element: (
      <ProtectedRoute>
        <ChangePasswordPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/convite/:token',
    element: <InvitationPage />,
  },
  {
    // Aceite público do contrato pelo link enviado à noiva — fora do ProtectedRoute/AppShell
    path: '/aceite/:orgId/:token',
    element: <ContractAcceptPage />,
  },
  // Formulário público do Comercial (sem login): só existe com a flag ligada.
  ...(FEATURES.comercial
    ? [{ path: '/contato/:orgId/:token', element: <PublicLeadFormPage /> }]
    : []),
  {
    // Password recovery deferred to post-Phase 1 — links to this route from LoginPage
    path: '/recuperar-senha',
    element: <NotFoundPage />,
  },
  {
    // Authenticated layout group — ProtectedRoute + AppShell wraps all children
    element: (
      <ProtectedRoute>
        <RequirePasswordChange>
          <>
            <ImpersonationBanner />
            <AppShell />
          </>
        </RequirePasswordChange>
      </ProtectedRoute>
    ),
    children: enabledRoutes,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
