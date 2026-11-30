import { expect, test, type Page } from '@playwright/test';
import { openAgendaAt, pickProfessional, pickSearchable } from '../support/agenda-ui';
import {
  createMemberWithRole,
  resetMemberAccessViaApi,
  setMemberAccessViaApi,
  type CreatedMember,
} from '../support/phase10';
import {
  brl,
  createClient,
  createProfessional,
  daysUntilNextWednesday,
  ownerToken,
  type CreatedPro,
} from '../support/phase3';
import { readSeedState, type SeedState } from '../support/seed-state';
import { loginViaUi } from '../support/ui';

test.use({ viewport: { width: 1600, height: 1500 } });
test.describe.configure({ mode: 'serial' });

/** Abre o "Cadastrar agendamento" clicando num horário livre da raia do profissional. */
async function openVisitForm(page: Page, proId: string, hhmm: string): Promise<void> {
  const slot = page.getByTestId(`slot-${proId}-${hhmm}`);
  await slot.scrollIntoViewIfNeeded();
  await slot.click();
  await expect(page.getByTestId('visit-form')).toBeVisible();
}

test.describe('Desconto no agendamento levado para a comanda (fase 12.1)', () => {
  let seed: SeedState;
  let token: string;
  let pro: CreatedPro;
  let client: { id: string; name: string };
  let gerente: CreatedMember;
  let atendente: CreatedMember;
  const ahead = daysUntilNextWednesday();

  test.beforeAll(async () => {
    seed = readSeedState();
    token = await ownerToken(seed);
    pro = await createProfessional(seed, token, 'Desconto');
    client = await createClient(token, 'Desconto');
    gerente = await createMemberWithRole(seed, token, 'MANAGER', 'DescGer');
    atendente = await createMemberWithRole(seed, token, 'ATTENDANT', 'DescAt');
  });

  test.afterAll(async () => {
    if (atendente) await resetMemberAccessViaApi(token, atendente.id);
  });

  test('Gerente dá 10% no agendamento, altera para R$ e remove, com histórico', async ({ page }) => {
    test.slow();
    const { serviceId, servicePrice } = seed.phase3;
    const full = Number(servicePrice);

    await loginViaUi(page, gerente.email, gerente.password);
    await openAgendaAt(page, ahead);
    await openVisitForm(page, pro.id, '10:00');
    await page.getByTestId('visit-client-search').fill(client.name);
    await page.getByTestId(`visit-client-option-${client.id}`).click();
    await pickSearchable(page, 'visit-line-0-service', serviceId);
    await pickProfessional(page, 0, pro.id);

    // ---- bloco Desconto (começa recolhido) ----
    const toggle = page.getByTestId('visit-discount-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(page.getByTestId('visit-discount-value')).toBeVisible();
    await page.getByTestId('visit-discount-type').selectOption('percent');
    await page.getByTestId('visit-discount-value').fill('1000');
    await expect(page.getByTestId('visit-discount-value')).toHaveValue('10,00');
    await page.getByTestId('visit-discount-reason').fill('Cliente fiel');
    await expect(page.getByTestId('visit-discount-estimate')).toContainText(
      `R$ ${(full * 0.1).toFixed(2).replace('.', ',')}`,
    );
    await page.getByTestId('visit-submit').click();
    await expect(page.getByText(/Comanda C-\d{4}-\d+ aberta/)).toBeVisible();

    // ---- abre a comanda pelo card ----
    const card = page.getByTestId(`lane-${pro.id}`).locator('[data-testid^="appointment-card-"]');
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.getByTestId('appointment-details')).toBeVisible();
    await page.getByTestId('appointment-open-comanda').click();
    await page.waitForURL(/\/comanda\/[0-9a-f-]+/);

    // ---- Subtotal, Desconto com autor/data/motivo e Total líquido ----
    await expect(page.getByTestId('comanda-subtotal')).toContainText(brl(full));
    const row = page.getByTestId('comanda-discount-row');
    await expect(row).toContainText('10%');
    await expect(row).toContainText(brl(full * 0.1));
    const meta = page.getByTestId('comanda-discount-meta');
    await expect(meta).toContainText(`Concedido por ${gerente.name}`);
    await expect(meta).toContainText(/em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
    await expect(meta).toContainText('Motivo: Cliente fiel');
    await expect(page.getByTestId('payment-total')).toHaveText(brl(full * 0.9));

    // ---- altera para R$ 5,00 ----
    await page.getByTestId('comanda-discount-edit').click();
    const dialog = page.getByTestId('discount-dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('discount-dialog-type').selectOption('amount');
    await dialog.getByTestId('discount-dialog-value').fill('500');
    await expect(dialog.getByTestId('discount-dialog-value')).toHaveValue('5,00');
    await dialog.getByTestId('discount-dialog-reason').fill('Ajuste combinado');
    await dialog.getByTestId('discount-dialog-submit').click();
    await expect(page.getByText('Desconto atualizado.', { exact: true })).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('R$ 5,00');
    await expect(page.getByTestId('comanda-discount-meta')).toContainText('Motivo: Ajuste combinado');
    await expect(page.getByTestId('payment-total')).toHaveText(brl(full - 5));

    // ---- remove ----
    await page.getByTestId('comanda-discount-remove').click();
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('discount-dialog-reason').fill('Cliente pagou cheio');
    await dialog.getByTestId('discount-dialog-submit').click();
    await expect(page.getByText('Desconto removido.', { exact: true })).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('comanda-discount-row')).toHaveCount(0);
    await expect(page.getByTestId('payment-total')).toHaveText(brl(full));
    // sem desconto, a ação "Dar desconto" volta a aparecer
    await expect(page.getByTestId('comanda-discount-add')).toBeVisible();

    // ---- histórico: 3 entradas, da mais recente para a mais antiga ----
    const historyToggle = page.getByTestId('comanda-discount-history-toggle');
    await expect(historyToggle).toHaveText(/Ver histórico \(3\)/);
    await historyToggle.click();
    const items = page.getByTestId('comanda-discount-history-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('Removido');
    await expect(items.nth(0)).toContainText('Motivo: Cliente pagou cheio');
    await expect(items.nth(1)).toContainText('Alterado');
    await expect(items.nth(1)).toContainText('R$ 5,00');
    await expect(items.nth(2)).toContainText('Concedido');
    await expect(items.nth(2)).toContainText('10%');
    for (let i = 0; i < 3; i += 1) await expect(items.nth(i)).toContainText(gerente.name);
  });

  test('Atendente só vê o Desconto com o item Conceder desconto', async ({ page }) => {
    await loginViaUi(page, atendente.email, atendente.password);
    // openAgendaAt navega pelo menu: o acesso do membro já carregou quando a agenda abre.
    await openAgendaAt(page, ahead);
    await openVisitForm(page, pro.id, '14:00');
    await expect(page.getByTestId('visit-deposit-toggle')).toBeVisible();
    await expect(page.getByTestId('visit-discount-toggle')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('visit-form')).toBeHidden();

    await setMemberAccessViaApi(token, atendente.id, [
      { itemId: 'conceder-desconto', enabled: true },
    ]);
    // o acesso é relido ao carregar a aplicação (recarga completa, volta ao início)
    await page.goto('/');
    await openAgendaAt(page, ahead);
    await openVisitForm(page, pro.id, '14:00');
    await expect(page.getByTestId('visit-discount-toggle')).toBeVisible();
    await page.getByTestId('visit-discount-toggle').click();
    await expect(page.getByTestId('visit-discount-reason')).toBeVisible();
  });
});
