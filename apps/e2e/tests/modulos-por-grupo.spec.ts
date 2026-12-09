import { expect, test, type Page } from '@playwright/test';
import { openAgendaAt, pickProfessional, pickSearchable } from '../support/agenda-ui';
import {
  createClient,
  createProfessional,
  daysUntilNextWednesday,
  ownerToken,
  type CreatedPro,
} from '../support/phase3';
import {
  clearOrgModulesViaApi,
  gqlRaw,
  platformToken,
  PLATFORM_EMAIL,
  PLATFORM_PASSWORD,
  setOrgModuleViaApi,
} from '../support/phase13';
import { readSeedState, type SeedState } from '../support/seed-state';
import { loginViaUi } from '../support/ui';

// Fase 13 — módulos por grupo de empresa, ponta a ponta (MOD-10, MOD-11, MOD-14).
// A empresa do seed fica no grupo Studio de noivas (8 de 10 módulos); o spec só mexe em
// exceções dela e limpa tudo no afterAll. Os grupos semeados nunca são editados.

test.use({ viewport: { width: 1600, height: 1200 } });
test.describe.configure({ mode: 'serial' });

const LEADS = `query { commercialLeads { total } }`;

function nav(page: Page) {
  return page.getByRole('navigation', { name: 'Navegação principal' });
}

/** /admin → aba Clientes → Editar a empresa do seed. */
async function openSeedClientEdit(page: Page, tradeName: string): Promise<void> {
  await page.goto('/admin');
  await page.getByTestId('admin-tab-clientes').click();
  await page.getByRole('row', { name: new RegExp(tradeName) }).getByRole('button', { name: 'Ações' }).click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  await expect(page.getByRole('heading', { name: 'Módulos da empresa' })).toBeVisible();
}

test.describe('Módulos por grupo de empresa (fase 13)', () => {
  let seed: SeedState;
  let platform: string;
  let owner: string;
  let tradeName: string;

  test.beforeAll(async () => {
    seed = readSeedState();
    platform = await platformToken();
    owner = await ownerToken(seed);
    tradeName = `E2E Salao ${seed.suffix}`;
    await clearOrgModulesViaApi(platform, seed.orgId);
  });

  test.afterAll(async () => {
    if (platform && seed) await clearOrgModulesViaApi(platform, seed.orgId);
  });

  test('admin desliga Comercial pelo /admin; o salão perde menu, rota e API; religar devolve', async ({
    browser,
  }) => {
    test.slow();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await loginViaUi(adminPage, PLATFORM_EMAIL, PLATFORM_PASSWORD);
    await openSeedClientEdit(adminPage, tradeName);

    // Antes: Comercial ligado, sem exceção.
    const sw = adminPage.getByTestId('client-module-comercial');
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await expect(adminPage.getByTestId('client-module-exception-comercial')).toHaveCount(0);

    // Desligar passa pela confirmação do que fica oculto.
    await sw.click();
    const confirm = adminPage.getByTestId('module-change-confirm');
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('ficam guardados e voltam ao religar');
    await expect(adminPage.getByTestId('module-change-confirm-ok')).toBeEnabled();
    await adminPage.getByTestId('module-change-confirm-ok').click();
    await expect(adminPage.getByTestId('client-module-exception-comercial')).toBeVisible();
    await expect(adminPage.getByTestId('client-module-exception-comercial')).toHaveText('exceção');
    await expect(sw).toHaveAttribute('aria-checked', 'false');

    // O ADMIN do salão, sem relogar: menu sem Comercial, rota redireciona, API recusa.
    const salonCtx = await browser.newContext();
    const salon = await salonCtx.newPage();
    await loginViaUi(salon, seed.owner.email, seed.owner.password);
    await salon.reload();
    await expect(nav(salon)).toBeVisible();
    await expect(nav(salon).getByRole('button', { name: 'Comercial', exact: true })).toHaveCount(0);
    await salon.goto('/comercial/leads');
    await expect(salon).not.toHaveURL(/\/comercial/);
    await expect(salon).not.toHaveURL(/\/login/);
    const denied = await gqlRaw(LEADS, owner);
    expect(denied.errors?.[0]?.extensions?.code).toBe('ACCESS_DENIED');
    expect(denied.errors?.[0]?.extensions?.reason).toBe('MODULE_DISABLED');

    // Religar pelo /admin (ligar grava direto, sem confirmação).
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await expect(adminPage.getByTestId('client-module-exception-comercial')).toHaveCount(0);

    // O mesmo token volta a passar; o menu volta ao recarregar.
    const ok = await gqlRaw(LEADS, owner);
    expect(ok.errors).toBeUndefined();
    await salon.reload();
    await expect(nav(salon).getByRole('button', { name: 'Comercial', exact: true })).toBeVisible();

    await salonCtx.close();
    await adminCtx.close();
  });

  test('com Comanda e caixa desligado, o salão agenda sem sinal/desconto e conclui sem comanda', async ({
    page,
  }) => {
    test.slow();
    const pro: CreatedPro = await createProfessional(seed, owner, 'Modulos');
    const client = await createClient(owner, 'Modulos');
    await setOrgModuleViaApi(platform, seed.orgId, 'comanda', false);

    await loginViaUi(page, seed.owner.email, seed.owner.password);
    await openAgendaAt(page, daysUntilNextWednesday());
    const slot = page.getByTestId(`slot-${pro.id}-11:00`);
    await slot.scrollIntoViewIfNeeded();
    await slot.click();
    await expect(page.getByTestId('visit-form')).toBeVisible();

    // Sem Comanda e caixa: nada de Sinal nem Desconto no formulário.
    await expect(page.getByTestId('visit-deposit-toggle')).toHaveCount(0);
    await expect(page.getByTestId('visit-discount-toggle')).toHaveCount(0);

    await page.getByTestId('visit-client-search').fill(client.name);
    await page.getByTestId(`visit-client-option-${client.id}`).click();
    await pickSearchable(page, 'visit-line-0-service', seed.phase3.serviceId);
    await pickProfessional(page, 0, pro.id);
    await page.getByTestId('visit-submit').click();
    await expect(page.getByText('Agendamento criado.')).toBeVisible();
    await expect(page.getByText(/Comanda C-\d{4}-\d+ aberta/)).toHaveCount(0);

    // Detalhe: sem comanda; "Concluir atendimento" conclui só o status.
    const card = page.locator('[data-testid^="appointment-card-"]').filter({ hasText: client.name });
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.getByTestId('appointment-open-comanda')).toHaveCount(0);
    await expect(page.getByTestId('appointment-finish-comanda')).toHaveCount(0);
    const complete = page.getByTestId('appointment-complete');
    await expect(complete).toHaveText(/Concluir atendimento/);
    await complete.click();
    await expect(page.getByText('Atendimento concluído.')).toBeVisible();

    // Religar Comanda e caixa: o formulário volta a ter Sinal e Desconto.
    await setOrgModuleViaApi(platform, seed.orgId, 'comanda', null);
    await page.reload();
    await openAgendaAt(page, daysUntilNextWednesday());
    const slot2 = page.getByTestId(`slot-${pro.id}-14:00`);
    await slot2.scrollIntoViewIfNeeded();
    await slot2.click();
    await expect(page.getByTestId('visit-form')).toBeVisible();
    await expect(page.getByTestId('visit-deposit-toggle')).toBeVisible();
    await expect(page.getByTestId('visit-discount-toggle')).toBeVisible();
  });

  test('aba Grupos lista os 3 grupos semeados com seus módulos', async ({ page }) => {
    await loginViaUi(page, PLATFORM_EMAIL, PLATFORM_PASSWORD);
    await page.goto('/admin');
    await page.getByTestId('admin-tab-grupos').click();
    await expect(page.getByRole('row', { name: /Studio de noivas.*8 de 10/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Salão de beleza.*5 de 10/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Clínica de estética.*7 de 10/ })).toBeVisible();
  });
});
