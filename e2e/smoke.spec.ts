import { expect, test } from "@playwright/test";

// F29: open the deployed app, move a slider, and check that the fair value changes.
test("moving a slider changes the fair value", async ({ page }) => {
  await page.goto("/");
  const fair = page.getByTestId("fair-value");
  await expect(fair).toContainText("₹", { timeout: 30_000 });
  const before = await fair.textContent();

  await page.getByRole("button", { name: "Assumptions" }).click();
  const slider = page.getByRole("slider", { name: "Year 1" });
  await slider.focus();
  for (let i = 0; i < 40; i++) await slider.press("ArrowRight");

  await expect(fair).not.toHaveText(before ?? "", { timeout: 30_000 });
});

test("every tab opens without an error message", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("fair-value")).toContainText("₹", { timeout: 30_000 });
  for (const name of ["Historical", "Forecast", "Valuation bridge", "Sensitivity", "Monte Carlo", "Peers", "Methodology", "Overview"]) {
    await page.getByRole("tab", { name, exact: true }).click();
    await expect(page.getByRole("tabpanel")).not.toBeEmpty();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  }
});

test("a share link reproduces the valuation", async ({ page, context }) => {
  await page.goto("/");
  const fair = page.getByTestId("fair-value");
  await expect(fair).toContainText("₹", { timeout: 30_000 });
  const before = await fair.textContent();
  await page.getByRole("button", { name: "Assumptions" }).click();
  const slider = page.getByRole("slider", { name: "Year 1" });
  await slider.focus();
  for (let i = 0; i < 40; i++) await slider.press("ArrowRight");
  await expect(fair).not.toHaveText(before ?? "", { timeout: 30_000 });
  await expect(page).toHaveURL(/#s=/);
  await page.waitForLoadState("networkidle");
  const changed = await fair.textContent();

  const second = await context.newPage();
  await second.goto(page.url());
  await expect(second.getByTestId("fair-value")).toHaveText(changed ?? "", { timeout: 30_000 });
});

test("the 3D intro plays, then the site opens", async ({ page }) => {
  await page.goto("/");
  const intro = page.getByRole("status", { name: "Loading the TCS valuation" });
  await expect(intro).toBeVisible();
  await expect(page.locator("canvas").first()).toBeVisible();
  // it leaves on its own once the data is in and the animation has played
  await expect(intro).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /What is TCS really worth/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the model" }).first()).toBeVisible();
});

test("the intro can be skipped, and is not shown again in the same visit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(page.getByRole("status", { name: "Loading the TCS valuation" })).toBeHidden({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByRole("status", { name: "Loading the TCS valuation" })).toHaveCount(0);
});

test("the scenario switch changes the fair value", async ({ page }) => {
  await page.goto("/#s=");
  const fair = page.getByTestId("fair-value");
  await expect(fair).toContainText("₹", { timeout: 30_000 });
  const base = await fair.textContent();
  await page.getByRole("radio", { name: "bull" }).click();
  await expect(fair).not.toHaveText(base ?? "", { timeout: 30_000 });
  await page.getByRole("radio", { name: "bear" }).click();
  await expect(fair).not.toHaveText(base ?? "", { timeout: 30_000 });
  await page.getByRole("radio", { name: "base" }).click();
  await expect(fair).toHaveText(base ?? "", { timeout: 30_000 });
});

test("the assumptions drawer opens, closes with Escape, and loads another company", async ({ page }) => {
  await page.goto("/#s=");
  await expect(page.getByTestId("fair-value")).toContainText("₹", { timeout: 30_000 });
  await page.getByRole("button", { name: "Assumptions" }).click();
  const drawer = page.getByRole("dialog", { name: "Assumptions" });
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  await page.getByRole("button", { name: "Assumptions" }).click();
  await page.getByLabel("Company ticker").fill("INFY");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  await expect(page.getByText("Infosys", { exact: false }).first()).toBeVisible({ timeout: 30_000 });
});
