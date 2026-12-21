import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import {
  createPageIssueCollector,
  expectNoHorizontalOverflow,
  expectNoRuntimeErrors,
  gotoAndWaitForPage,
  localizedPages
} from "./helpers";

// The Mitmach button only renders once a Web3Forms access key is configured
// in src/_data/volunteerForm.json, so these tests skip while it is empty.
for (const localizedPage of localizedPages) {
  test.describe(`${localizedPage.locale} volunteer form`, () => {
    test(`opens, validates and submits on ${localizedPage.path}`, async ({ page }, testInfo) => {
      const collector = createPageIssueCollector(page);
      let submitted: Record<string, string> | null = null;

      await page.route("https://api.web3forms.com/submit", async (route) => {
        submitted = route.request().postDataJSON();
        await route.fulfill({ status: 200, contentType: "application/json", body: '{"success":true}' });
      });

      await gotoAndWaitForPage(page, localizedPage.path);

      const openButton = page.locator("[data-volunteer-open]");
      test.skip((await openButton.count()) === 0, "No Web3Forms access key configured.");

      const dialog = page.locator("#volunteer-dialog");
      await openButton.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("#volunteer-name")).toBeFocused();
      await expectNoHorizontalOverflow(page, testInfo);

      const results = await new AxeBuilder({ page })
        .include("#volunteer-dialog")
        .withTags(["wcag2a", "wcag2aa", "best-practice"])
        .disableRules(["color-contrast"])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);

      await dialog.locator("#volunteer-name").fill("Testi");
      await dialog.locator("#volunteer-email").fill("test@example.org");
      await dialog.locator('[type="submit"]').click();
      expect(submitted, "Expected no submission without a selected activity.").toBeNull();

      const tasks = dialog.locator('input[name="tasks"]');
      await tasks.nth(0).check();
      await tasks.nth(2).check();
      await dialog.locator('[type="submit"]').click();
      expect(submitted, "Expected no submission without a selected time slot.").toBeNull();

      const slots = dialog.locator('input[name="slots"]');
      await slots.nth(0).check();
      await slots.nth(6).check();
      await dialog.locator('[type="submit"]').click();

      await expect(dialog.locator("[data-volunteer-status]")).toHaveAttribute("data-state", "success");
      expect(submitted).toMatchObject({ name: "Testi", email: "test@example.org" });
      const groupValues = Object.entries(submitted!)
        .filter(([key]) => !["access_key", "subject", "from_name", "name", "email", "message"].includes(key))
        .map(([, value]) => value.split(", "));
      expect(groupValues).toEqual([expect.any(Array), expect.any(Array)]);
      expect(groupValues.map((values) => values.length)).toEqual([2, 2]);
      expect(submitted!.access_key).toBeTruthy();

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(openButton).toBeFocused();

      expectNoRuntimeErrors(collector);
    });
  });
}
