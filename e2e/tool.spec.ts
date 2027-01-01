import { expect, test, type Page } from "@playwright/test";
import { accessible, fits, openApp, watchClipboard } from "./helpers";
import { createPrompt, filePrompt, importText, libraryText, readDownload } from "./library";

const words = {
  fr: { title: "Relance de facture", saved: "Version enregistrée.", restore: /^Restaurer 1\./ },
  en: { title: "Invoice reminder", saved: "Version saved.", restore: /^Restore 1\./ },
};
const card = (page: Page, title: string) => page.getByTestId("card").filter({ hasText: title });
const clipboard = async (page: Page) =>
  (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n");

for (const language of ["fr", "en"] as const) {
  const { title, saved, restore } = words[language];

  test("FICHE: a missing variable needs a decision, " + language, async ({ page }) => {
    await watchClipboard(page);
    await openApp(page, language);
    await page.evaluate(() => navigator.clipboard.writeText("before"));
    await page.getByTestId("examples").click();
    await expect(page.getByTestId("card")).toHaveCount(8);
    await createPrompt(page, title, "Bonjour {{nom}},\nmontant : {{montant}} {{!libre}}");
    await expect(page.getByTestId("notice")).toContainText(saved);
    await page.getByTestId("view-use").click();
    await page.getByRole("textbox", { name: "nom", exact: true }).fill("Ada <b>");
    await page.getByTestId("copy").click();
    await expect(page.getByTestId("missing-decision")).toContainText("montant");
    expect(await clipboard(page)).toBe("before");
    await page.getByTestId("copy-anyway").click();
    await expect
      .poll(() => clipboard(page))
      .toBe("Bonjour Ada <b>,\nmontant : {{montant}} {{libre}}");
    await page.getByTestId("complete").click();
    await expect(page.getByRole("textbox", { name: "montant" })).toBeFocused();
    await page.keyboard.type("120 €");
    await expect(page.getByTestId("missing")).toHaveCount(0);
    await page.getByTestId("copy").click();
    await expect.poll(() => clipboard(page)).toBe("Bonjour Ada <b>,\nmontant : 120 € {{libre}}");
    await card(page, title).getByRole("button").nth(1).click();
    await accessible(page);
    await fits(page);
    await page.screenshot({
      path: `test-results/filled-${language}-${String(page.viewportSize()?.width)}.png`,
      fullPage: true,
    });
  });

  test(
    "FICHE: restores an old version, exports and imports back, " + language,
    async ({ page }) => {
      await openApp(page, language);
      await createPrompt(page, title, "premier texte");
      await page.getByTestId("edit-text").fill("second texte");
      await page.getByTestId("save").click();
      await page.getByTestId("view-history").click();
      await expect(page.getByTestId("version")).toHaveCount(2);
      await page.getByRole("button", { name: restore }).click();
      await expect(page.getByTestId("version")).toHaveCount(3);
      await expect(page.getByTestId("notice")).toBeVisible();
      await expect(page.getByTestId("notice")).toHaveCount(0);
      await accessible(page);
      await fits(page);
      await page.screenshot({
        path: `test-results/history-${language}-${String(page.viewportSize()?.width)}.png`,
        fullPage: true,
      });
      await page.reload();
      await card(page, title).getByRole("checkbox").check();
      const downloading = page.waitForEvent("download");
      await page.getByTestId("export").click();
      const download = await downloading;
      expect(download.suggestedFilename()).toMatch(/-\d{4}-\d{2}-\d{2}\.json$/);
      const { text, prompts } = await readDownload(download);
      expect(prompts).toHaveLength(1);
      const texts = ["premier texte", "second texte", "premier texte"];
      expect(prompts[0]?.versions.map((version) => version.text)).toEqual(texts);
      await page.evaluate(() => {
        localStorage.clear();
      });
      await page.reload();
      await expect(page.getByTestId("card")).toHaveCount(0);
      await importText(page, text);
      await page.getByTestId("import-apply").click();
      await card(page, title).getByRole("button").first().click();
      await expect(page.getByTestId("final")).toHaveText("premier texte");
      await page.getByTestId("view-history").click();
      await expect(page.getByTestId("version")).toHaveCount(3);
      await card(page, title).getByRole("checkbox").check();
      const again = page.waitForEvent("download");
      await page.getByTestId("export").click();
      expect((await readDownload(await again)).text).toBe(text);
    },
  );
}

test("sorts by favorite, filters by category and search", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("examples").click();
  await card(page, "Relire une fonction").getByRole("button").nth(1).click();
  await expect(page.getByTestId("card").first()).toContainText("Relire une fonction");
  await page.getByTestId("favorites-only").click();
  await expect(page.getByTestId("card")).toHaveCount(1);
  await page.getByTestId("favorites-only").click();
  await page.getByTestId("category").selectOption({ label: "Rédaction" });
  await expect(page.getByTestId("card")).toHaveCount(2);
  await page.getByTestId("search").fill("modele");
  await expect(page.getByTestId("card")).toHaveCount(1);
  await page.getByTestId("search").fill("zzz");
  await expect(page.getByTestId("shown")).toContainText("Aucun prompt");
});

test("deletion can be undone with its versions and its draft", async ({ page }) => {
  await openApp(page);
  await createPrompt(page, "À garder", "un");
  await page.getByTestId("edit-text").fill("deux");
  await page.getByTestId("remove").click();
  await expect(page.getByTestId("card")).toHaveCount(0);
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("card")).toHaveCount(1);
  await expect(page.getByTestId("final")).toHaveText("deux");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("discard").click();
  await expect(page.getByTestId("edit-text")).toHaveValue("un");
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("edit-text")).toHaveValue("deux");
});

test("undoing a discard never replaces what was typed after it", async ({ page }) => {
  await openApp(page);
  await createPrompt(page, "À garder", "un");
  await page.getByTestId("edit-text").fill("deux");
  await page.getByTestId("discard").click();
  await expect(page.getByTestId("undo")).toBeVisible();
  await page.getByTestId("edit-text").fill("trois");
  await expect(page.getByTestId("undo")).toHaveCount(0);
  await expect(page.getByTestId("edit-text")).toHaveValue("trois");
});

test("drafts survive opening another prompt", async ({ page }) => {
  await openApp(page);
  await createPrompt(page, "Premier", "un");
  await page.getByTestId("edit-text").fill("brouillon");
  await page.getByTestId("new").click();
  await page.getByTestId("edit-title").fill("Jamais enregistré");
  await page.getByTestId("save").click();
  await expect(page.getByTestId("editor")).toContainText("Écrivez un texte");
  await card(page, "Premier").getByRole("button").first().click();
  await expect(page.getByTestId("final")).toHaveText("brouillon");
  await page.getByTestId("loose-drafts").getByRole("button").click();
  await expect(page.getByTestId("edit-title")).toHaveValue("Jamais enregistré");
});

test("asks what to do with a prompt already present", async ({ page }) => {
  await openApp(page);
  await importText(page, libraryText([filePrompt("a", "Alpha", "un"), filePrompt("b", "B", "x")]));
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("card")).toHaveCount(2);
  const incoming = [filePrompt("a", "Alpha", "deux"), filePrompt("b", "B", "x")];
  await importText(page, libraryText([...incoming, filePrompt("c", "C", "y")]));
  await expect(page.getByTestId("import-summary")).toHaveText(
    "1 à ajouter, 0 à remplacer, 2 sans changement",
  );
  await page.getByTestId("choice-replace").click();
  await expect(page.getByTestId("import-summary")).toContainText("1 à remplacer");
  await accessible(page);
  await fits(page);
  await page.screenshot({
    path: `test-results/import-fr-${String(page.viewportSize()?.width)}.png`,
    fullPage: true,
  });
  await page.getByTestId("import-apply").click();
  await expect(card(page, "Alpha")).toContainText("2 versions");
  await importText(page, libraryText([filePrompt("a", "Alpha", "trois")]));
  await page.getByTestId("choice-both").click();
  await page.getByTestId("import-apply").click();
  await expect(card(page, "Alpha (2)")).toContainText("1 version");
});

test("shows a hostile file as text and refuses a broken one", async ({ page }) => {
  await openApp(page);
  const title = '<img src=x onerror="document.title=1">';
  await importText(page, libraryText([filePrompt("__proto__", title, "<script>1</script>")]));
  await page.getByTestId("import-apply").click();
  await page.getByRole("button", { name: title, exact: true }).click();
  await expect(page.getByTestId("final")).toHaveText("<script>1</script>");
  await expect(page.locator("main img")).toHaveCount(0);
  await importText(page, libraryText([{ id: "x" }]));
  await expect(page.getByTestId("import-problem")).toContainText("Prompt n° 1");
  await importText(page, "{");
  await expect(page.getByTestId("import-problem")).toContainText("JSON valide");
  await expect(page.getByTestId("card")).toHaveCount(1);
});

test("default values, reset and duplication", async ({ page }) => {
  await openApp(page);
  await createPrompt(page, "Mail", "Ton {{ton:=cordial}} pour {{client}}");
  await page.getByTestId("view-use").click();
  await expect(page.getByTestId("missing")).toHaveText("1 variable vide\u00a0: client");
  await page.getByRole("textbox", { name: "client" }).fill("Ada");
  await expect(page.getByTestId("final")).toHaveText("Ton cordial pour Ada");
  await page.getByRole("textbox", { name: "ton", exact: true }).fill("");
  await expect(page.getByTestId("final")).toHaveText("Ton {{ton}} pour Ada");
  await page.getByTestId("reset-values").click();
  await expect(page.getByTestId("final")).toHaveText("Ton cordial pour {{client}}");
  await expect(page.getByRole("textbox", { name: "ton", exact: true })).toBeFocused();
  await page.getByTestId("view-edit").click();
  await page.getByTestId("duplicate").click();
  await expect(page.getByTestId("edit-title")).toHaveValue("Mail (2)");
  await expect(page.getByTestId("card")).toHaveCount(1);
  await page.getByTestId("save").click();
  await expect(page.getByTestId("card")).toHaveCount(2);
  await accessible(page);
  await fits(page);
});

test("search also looks at categories", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("examples").click();
  await page.getByTestId("search").fill("reunion");
  await expect(card(page, "Compte rendu")).toHaveCount(1);
});
