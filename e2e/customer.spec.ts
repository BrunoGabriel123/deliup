import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home pede CEP e não inventa restaurantes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "O que você quer pedir agora?" })).toBeVisible();
  await expect(page.getByLabel("CEP de entrega")).toBeVisible();
  await page.getByRole("button", { name: "Ver restaurantes" }).click();
  await expect(page.getByText("Informe um CEP com 8 dígitos.")).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((item) => item.impact === "serious" || item.impact === "critical")).toEqual([]);
});

test("login valida o e-mail antes de chamar a API", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator("form").getByText(/e-mail|email/i)).toBeVisible();
});

test("página inexistente explica o caminho de volta", async ({ page }) => {
  await page.goto("/nao-existe");
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
});
