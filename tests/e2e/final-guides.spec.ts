import { expect, test } from '@playwright/test';

test('la guía visual del final se abre desde la entrada de la materia y vuelve al hub', async ({ page }) => {
  for (const [subject, title] of [['sym', 'SyM en un día'], ['iisw', 'IISW en un día']] as const) {
    await page.goto(`./#/m/${subject}?examen=final`);
    await page.getByRole('link', { name: /Guía visual del final/ }).click();
    await expect(page).toHaveTitle(title);
    const probe = page.locator('#m1 .probe').first();
    await probe.getByRole('button', { name: 'Falso' }).click();
    await expect(probe.locator('.stamp')).toBeVisible();
    await expect(probe.locator('.why')).toBeVisible();
    await page.locator('#m1 .got').click();
    await expect(page.locator('#m1 .got')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#prog')).toContainText('1 de 12');
    await page.getByRole('link', { name: /Volver al hub/ }).click();
    await expect(page.locator('.shead h1')).toBeVisible();
  }
});
