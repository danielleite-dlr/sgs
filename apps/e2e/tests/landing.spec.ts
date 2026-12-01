import { expect, test } from '@playwright/test';

const TITLE = 'Agenda, comanda e caixa do seu studio no mesmo lugar.';

test.describe('landing na raiz', () => {
  test('visitante sem login vê a landing e chega ao login pelo link', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();

    const login = page.getByRole('link', { name: 'Já sou cliente' }).first();
    await expect(login).toHaveAttribute('href', '/login');
    await login.click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('app Android na raiz', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14) GestorBeautyApp/1' });

  test('sem login vai direto ao sistema (cai no login)', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
  });
});
