import { expect, test } from '@playwright/test';
import { openAgendaAt } from '../support/agenda-ui';
import {
  createProfessional,
  createVisit,
  ownerToken,
  spDate,
  spInstant,
  type CreatedPro,
} from '../support/phase3';
import { readSeedState, type SeedState } from '../support/seed-state';
import { loginViaUi } from '../support/ui';

// Quick 261209-agd: a agenda abre duas horas antes do primeiro atendimento do dia,
// em vez de ficar parada nas 07:00.
test.use({ viewport: { width: 1280, height: 720 } });

// Dia só deste spec: os outros usam hoje, amanhã ou a próxima quarta.
const AHEAD = 11;

test.describe('Agenda: rolagem inicial', () => {
  let seed: SeedState;
  let pro: CreatedPro;

  test.beforeAll(async () => {
    seed = readSeedState();
    const token = await ownerToken(seed);
    pro = await createProfessional(seed, token, 'RolIni');
    const day = spDate(AHEAD);
    const visit = await createVisit(token, {
      clientId: seed.phase3.clientId,
      serviceId: seed.phase3.serviceId,
      professionalId: pro.id,
      startsAt: spInstant(day, '17:00'),
      endsAt: spInstant(day, '18:00'),
    });
    expect(visit.errors).toEqual([]);
  });

  test('dia que começa às 17:00 abre nas 15:00, com o card já visível', async ({ page }) => {
    await loginViaUi(page, seed.owner.email, seed.owner.password);
    await openAgendaAt(page, AHEAD);
    const lane = page.getByTestId(`lane-${pro.id}`);
    await expect(lane).toBeVisible();
    const scroll = page.getByTestId('schedule-scroll');

    // 30 meias-horas na faixa 07h-22h; 15:00 é a 16ª linha a partir das 07:00.
    const slotHeight = (await lane.evaluate((el) => el.getBoundingClientRect().height)) / 30;
    const rolagemMaxima = await scroll.evaluate((el) => el.scrollHeight - el.clientHeight);
    const esperado = Math.min((15 - 7) * 2 * slotHeight, rolagemMaxima);
    expect(esperado).toBeGreaterThan(0);

    await expect
      .poll(async () => scroll.evaluate((el) => el.scrollTop))
      .toBeCloseTo(esperado, 0);

    // O atendimento das 17:00 cabe na parte visível da grade.
    const card = lane.getByTestId(/^appointment-card-/).first();
    const caixa = (await card.boundingBox())!;
    const janela = (await scroll.boundingBox())!;
    expect(caixa.y).toBeGreaterThanOrEqual(janela.y);
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(janela.y + janela.height);
  });
});
