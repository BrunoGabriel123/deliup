import { expect, test } from "@playwright/test";

test("área do gestor sem sessão volta para o login", async ({ page }) => {
  await page.goto("/gestor/pedidos");
  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByRole("heading", { name: "Operação" })).toBeVisible();
});

test("planos não finge assinatura quando a sessão não existe", async ({ page }) => {
  await page.goto("/admin/planos");
  await expect(page).toHaveURL(/\/entrar/);
});
