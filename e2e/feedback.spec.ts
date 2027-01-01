import { expect, test, type Page } from "@playwright/test";
import { accessible, fits, openApp } from "./helpers";
import { createPrompt, filePrompt, importText, LIBRARY_KEY, libraryText } from "./library";

const card = (page: Page, title: string) => page.getByTestId("card").filter({ hasText: title });
const openCard = (page: Page, title: string) =>
  card(page, title).getByRole("button").first().click();

/** A prompt with `count` versions, numbered from 1. */
function longPrompt(count: number) {
  const { versions, ...rest } = filePrompt("long", "Long", "");
  const [model] = versions;
  return {
    ...rest,
    versions: Array.from({ length: count }, (_, i) => ({ ...model, text: "t" + String(i + 1) })),
  };
}

async function start(page: Page, prompts: unknown[]) {
  await openApp(page);
  await importText(page, libraryText(prompts));
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("card")).toHaveCount(prompts.length);
}

test("one header only, whatever was opened before", async ({ page }) => {
  await start(page, [filePrompt("a", "Alpha", "un"), filePrompt("b", "Beta", "deux")]);
  const header = page.getByTestId("panel").getByRole("heading", { level: 2 });
  for (const title of ["Alpha", "Beta", "Alpha"]) {
    await openCard(page, title);
    await expect(header).toHaveText([title]);
    await page.getByTestId("view-edit").click();
    await expect(header).toHaveText([title]);
  }
  await page.getByTestId("duplicate").click();
  await expect(header).toHaveText(["Alpha (2)"]);
  await openCard(page, "Beta");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("new").click();
  await expect(header).toHaveText(["Nouveau prompt"]);
  // The waiting copy keeps its title for itself.
  await openCard(page, "Alpha");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("duplicate").click();
  await expect(header).toHaveText(["Alpha (3)"]);
});

test("an offer to undo outlives other actions, one after the other", async ({ page }) => {
  const titles = ["Alpha", "Beta", "Gamma"];
  await start(
    page,
    titles.map((title) => filePrompt(title, title, "un")),
  );
  for (const title of ["Alpha", "Beta"]) {
    await openCard(page, title);
    await page.getByTestId("view-edit").click();
    await page.getByTestId("remove").click();
    await expect(page.getByTestId("offer")).toContainText(title);
    await expect(page.getByTestId("undo")).toBeFocused();
  }
  await card(page, "Gamma").getByRole("button").nth(1).click();
  await openCard(page, "Gamma");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("edit-text").fill("deux");
  // By keyboard: Safari gives no focus to a button that is clicked.
  await page.getByTestId("save").press("Enter");
  await expect(page.getByTestId("save")).toBeFocused();
  await expect(page.getByTestId("notice")).toContainText("Version enregistrée");
  await accessible(page);
  await fits(page);
  await page.getByTestId("undo").click();
  await expect(card(page, "Beta")).toHaveCount(1);
  await expect(page.getByTestId("offer")).toContainText("Alpha");
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("card")).toHaveCount(3);
  await expect(page.getByTestId("offer")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Alpha" })).toBeFocused();
});

test("a refused undo can be tried again", async ({ page, context }) => {
  const others = Array.from({ length: 499 }, (_, i) => filePrompt("p" + String(i), "P", "x"));
  await start(page, [filePrompt("a", "Alpha", "un"), ...others]);
  await openCard(page, "Alpha");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("remove").click();
  const other = await context.newPage();
  await openApp(other);
  await createPrompt(other, "Intrus", "x");
  await expect(page.getByTestId("card")).toHaveCount(500);
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("notice")).toContainText("500 prompts");
  await other.getByTestId("remove").click();
  await expect(page.getByTestId("card")).toHaveCount(499);
  await page.getByTestId("undo").click();
  await expect(card(page, "Alpha")).toHaveCount(1);
  await expect(page.getByTestId("offer")).toHaveCount(0);
});

test("undo joins the history of a prompt saved again in another tab", async ({ page, context }) => {
  await start(page, [longPrompt(10)]);
  const other = await context.newPage();
  await openApp(other);
  await openCard(other, "Long");
  await other.getByTestId("view-edit").click();
  await other.getByTestId("edit-text").fill("autre onglet");
  await openCard(page, "Long");
  await page.getByTestId("view-edit").click();
  await page.getByTestId("remove").click();
  await other.getByTestId("save").click();
  await other.getByTestId("keep-mine").click();
  await expect(card(page, "Long")).toContainText("1 version");
  await page.getByTestId("undo").click();
  await expect(card(page, "Long")).toContainText("11 versions");
  await expect(page.getByTestId("final")).toHaveText("autre onglet");
});

test("fifty versions: a refusal is in view and a double click deletes nothing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page, [longPrompt(50)]);
  await openCard(page, "Long");
  await page.getByTestId("view-history").click();
  await page.getByRole("button", { name: /^Restaurer 5\./ }).click();
  await expect(page.getByTestId("prompt-problem")).toBeInViewport();
  await fits(page);
  for (const view of ["history", "edit"]) {
    await page.getByTestId("view-" + view).click();
    const button = page.getByTestId("drop-oldest");
    if (view === "edit") {
      await page.getByTestId("edit-text").fill("t51");
      await page.getByTestId("save").click();
    }
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw Error("no button");
    for (const part of [0.1, 0.5, 0.9]) {
      await button.dblclick({ position: { x: box.width / 2, y: box.height * part } });
      await expect(card(page, "Long")).toContainText("50 versions");
      const decline = page.getByTestId("drop-oldest-cancel");
      if (await decline.count()) await decline.click();
      await expect(button).toBeFocused();
    }
  }
  await page.getByTestId("drop-oldest").click();
  await page.getByTestId("drop-oldest-confirm").click();
  await expect(card(page, "Long")).toContainText("40 versions");
  await page.getByTestId("save").click();
  await expect(card(page, "Long")).toContainText("41 versions");
});

test("an import too large can leave out a new prompt", async ({ page }) => {
  const text = "x".repeat(20_000);
  const many = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => filePrompt("p" + String(from + i), "P", text));
  await start(page, many(0, 196));
  const before = await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
  await importText(page, libraryText(many(196, 4)));
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("import-preview")).toContainText("4 millions");
  expect(await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY)).toBe(before);
  for (const index of [1, 2, 3]) await page.getByTestId("choice-skip").nth(index).click();
  await expect(page.getByTestId("import-summary")).toContainText("1 à ajouter");
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("card")).toHaveCount(197);
});

test("says what it does with unusual braces and with a hidden prompt", async ({ page }) => {
  await openApp(page);
  const text = "{{! note }} {{input type=text}} {{ton:=sec}} {{ton:=doux}}";
  await createPrompt(page, "Accolades", text);
  await page.getByTestId("view-use").click();
  await expect(page.getByTestId("final")).toHaveText("{{! note }} {{input type=text}} sec sec");
  await expect(page.getByTestId("ignored")).toContainText("{{! note }} {{input type=text}}");
  await expect(page.getByTestId("competing")).toContainText("ton");
  await page.getByTestId("search").fill("introuvable");
  await expect(page.getByTestId("shown")).toContainText("Le prompt ouvert est masqué");
});

test("fifty deleted versions come back as a copy, closing one offer keeps the others", async ({
  page,
  context,
}) => {
  await start(page, [longPrompt(50), filePrompt("b", "Beta", "deux")]);
  const other = await context.newPage();
  await openApp(other);
  await openCard(other, "Long");
  await other.getByTestId("view-edit").click();
  await other.getByTestId("edit-text").fill("autre onglet");
  for (const title of ["Long", "Beta"]) {
    await openCard(page, title);
    await page.getByTestId("view-edit").click();
    await page.getByTestId("remove").click();
  }
  await other.getByTestId("save").click();
  await other.getByTestId("keep-mine").click();
  await expect(card(page, "Long")).toContainText("1 version");
  await page.getByTestId("offer").getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByTestId("offer")).toContainText("Long");
  await page.getByTestId("undo").click();
  await expect(card(page, "Long (2)")).toContainText("50 versions");
  await expect(page.getByTestId("final")).toHaveText("t50");
  await expect(page.getByTestId("offer")).toHaveCount(0);
});

test("the import does what its summary says when another tab moves", async ({ page, context }) => {
  await start(page, [filePrompt("a", "Alpha", "un")]);
  await importText(page, libraryText([filePrompt("a", "Alpha", "x"), filePrompt("b", "B", "y")]));
  await page.getByTestId("choice-replace").click();
  const other = await context.newPage();
  await openApp(other);
  await openCard(other, "Alpha");
  await other.getByTestId("view-edit").click();
  await other.getByTestId("remove").click();
  await expect(page.getByTestId("import-summary")).toContainText("2 à ajouter, 0 à remplacer");
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("notice")).toContainText("Ajoutés\u00a0: 2");
  await expect(page.getByTestId("card")).toHaveCount(2);
});
