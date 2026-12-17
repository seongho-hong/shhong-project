import { expect, test } from "@playwright/test";

test("시작 화면이 열리고 이름 없이는 시작할 수 없다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("퇴근 눈치 게임");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("퇴근 눈치 게임");
  await expect(page.getByRole("button", { name: "퇴근 시작" })).toBeDisabled();

  await page.getByLabel("이름").fill("김대리");
  await expect(page.getByRole("button", { name: "퇴근 시작" })).toBeEnabled();
});
