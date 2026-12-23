import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { accessible, fits, openApp } from "./helpers";
import {
  createPrompt,
  filePrompt,
  LIBRARY_KEY,
  libraryText,
  readDownload,
  storedLibrary,
} from "./library";

test("two tabs: neither overwrites the other in silence", async ({ page, context }) => {
  await openApp(page);
  await createPrompt(page, "Partagé", "départ");
  const other = await context.newPage();
  await openApp(other);
  await other.getByTestId("card").getByRole("button").first().click();
  await other.getByTestId("view-edit").click();
  await other.getByTestId("edit-text").fill("texte B");
  await page.getByTestId("edit-text").fill("texte A");
  await page.getByTestId("save").click();
  await expect(other.getByTestId("card")).toContainText("2 versions");
  await other.getByTestId("save").click();
  await expect(other.getByTestId("prompt-problem")).toBeVisible();
  await expect(other.getByTestId("card")).toContainText("2 versions");
  await other.getByTestId("keep-mine").click();
  await expect(page.getByTestId("card")).toContainText("3 versions");
  await expect(page.getByTestId("edit-text")).toHaveValue("texte B");
  // Deleted here while edited there.
  await other.getByTestId("edit-text").fill("texte C");
  await page.getByTestId("remove").click();
  await expect(other.getByTestId("loose-drafts")).toBeVisible();
  await other.getByTestId("save").click();
  await expect(other.getByTestId("prompt-problem")).toContainText("supprimé");
  await other.getByTestId("keep-mine").click();
  await expect(page.getByTestId("card")).toContainText("1 version");
});

test("a full storage keeps the draft and offers a download", async ({ page }) => {
  await openApp(page);
  await createPrompt(page, "Important", "un");
  const before = await storedLibrary(page);
  await page.evaluate(() => {
    let filler = "";
    for (let size = 4_194_304; size >= 1; size = Math.floor(size / 2)) {
      try {
        localStorage.setItem("cds.bibliotheque-prompts.v1.filler", filler + "x".repeat(size));
        filler += "x".repeat(size);
      } catch {
        // Too large: try half of it.
      }
    }
  });
  await page.getByTestId("edit-text").fill("texte trop long pour la place restante");
  await page.getByTestId("save").click();
  await expect(page.getByTestId("failure")).toContainText("refusé");
  await accessible(page);
  await fits(page);
  expect(await storedLibrary(page)).toBe(before);
  const downloading = page.waitForEvent("download");
  await page.getByTestId("download-change").click();
  const { prompts } = await readDownload(await downloading);
  expect(prompts[0]?.versions.map(({ text }) => text)).toEqual([
    "un",
    "texte trop long pour la place restante",
  ]);
  await expect(page.getByTestId("edit-text")).toHaveValue("texte trop long pour la place restante");
});

test("stores a library close to the announced limit", async ({ page }) => {
  await openApp(page);
  const text = "x".repeat(20_000);
  const prompts = Array.from({ length: 195 }, (_, i) => filePrompt("p" + String(i), "P", text));
  const large = libraryText(prompts);
  expect(large.length).toBeGreaterThan(3_900_000);
  await page.getByTestId("import-file").setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(large),
  });
  await page.getByTestId("import-apply").click();
  await expect(page.getByTestId("shown")).toContainText("195");
  await page.reload();
  await expect(page.getByTestId("shown")).toContainText("195");
});

test("damaged content is never erased without a decision", async ({ page }) => {
  await openApp(page);
  const raw = libraryText([filePrompt("a", "Lisible", "un"), { id: "b" }]);
  await page.getByTestId("new").click();
  await page.getByTestId("edit-title").fill("Nouveau");
  await page.getByTestId("edit-text").fill("deux");
  await page.evaluate(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [LIBRARY_KEY, raw] as const,
  );
  // Another tab damages the library while a prompt is being written.
  await page.getByTestId("save").click();
  await expect(page.getByTestId("damaged")).toContainText("1 prompt mémorisé");
  await expect(page.getByTestId("new")).toHaveCount(0);
  await expect(page.getByTestId("examples")).toHaveCount(0);
  await expect(page.getByText("Votre bibliothèque est vide")).toHaveCount(0);
  await expect(page.getByTestId("failure")).toContainText("illisible");
  expect(await storedLibrary(page)).toBe(raw);
  await accessible(page);
  await fits(page);
  const downloading = page.waitForEvent("download");
  await page.getByTestId("download-raw").click();
  expect(readFileSync(await (await downloading).path(), "utf8")).toBe(raw);
  await page.getByTestId("repair").click();
  await page.getByTestId("repair-cancel").click();
  expect(await storedLibrary(page)).toBe(raw);
  await page.getByTestId("repair").click();
  await page.getByTestId("repair-confirm").click();
  await expect(page.getByTestId("damaged")).toHaveCount(0);
  await page.getByTestId("save").click();
  await expect(page.getByTestId("card")).toHaveCount(2);
});

test("a library from a newer version is kept, with no offer to erase it", async ({ page }) => {
  await openApp(page);
  const raw = JSON.stringify({ format: "cds-prompt-library", version: 2, prompts: [] });
  await page.getByTestId("new").click();
  await page.getByTestId("edit-title").fill("Nouveau");
  await page.getByTestId("edit-text").fill("deux");
  await page.evaluate(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [LIBRARY_KEY, raw] as const,
  );
  await page.getByTestId("save").click();
  await expect(page.getByTestId("failure")).toContainText("version plus récente");
  await expect(page.getByTestId("damaged")).toContainText("version plus récente");
  await expect(page.getByTestId("download-raw")).toBeVisible();
  await expect(page.getByTestId("repair")).toHaveCount(0);
  expect(await storedLibrary(page)).toBe(raw);
  // Reloading drops the draft: ask nothing, then look at the page as it opens.
  page.on("dialog", (dialog) => void dialog.accept());
  await page.reload();
  await expect(page.getByTestId("damaged")).toBeVisible();
  await expect(page.getByTestId("new")).toHaveCount(0);
  await expect(page.getByTestId("examples")).toHaveCount(0);
  await expect(page.getByText("Votre bibliothèque est vide")).toHaveCount(0);
  await accessible(page);
  await fits(page);
  await page.screenshot({
    path: `test-results/newer-${String(page.viewportSize()?.width)}.png`,
    fullPage: true,
  });
});

test("an unreadable library is not called empty", async ({ page }) => {
  await openApp(page);
  await expect(page.getByText("Votre bibliothèque est vide")).toBeVisible();
  await page.evaluate((key) => {
    localStorage.setItem(key, "{oops");
  }, LIBRARY_KEY);
  await page.reload();
  await expect(page.getByTestId("damaged")).toContainText("illisible");
  await expect(page.getByTestId("new")).toHaveCount(0);
  await expect(page.getByTestId("examples")).toHaveCount(0);
  await expect(page.getByText("Votre bibliothèque est vide")).toHaveCount(0);
  await page.getByTestId("repair").click();
  await page.getByTestId("repair-confirm").click();
  await expect(page.getByText("Votre bibliothèque est vide")).toBeVisible();
  await expect(page.getByTestId("new")).toBeVisible();
});

test("a full history asks before deleting old versions", async ({ page }) => {
  await openApp(page);
  const base = filePrompt("a", "Complet", "v");
  const versions = Array.from({ length: 50 }, (_, i) => ({
    savedAt: "2026-01-05T10:00:00.000Z",
    title: "Complet",
    category: "",
    text: "v" + String(i + 1),
  }));
  await page.evaluate(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [LIBRARY_KEY, libraryText([{ ...base, versions }])] as const,
  );
  await page.reload();
  await page.getByTestId("card").getByRole("button").first().click();
  await page.getByTestId("view-edit").click();
  await page.getByTestId("edit-text").fill("v51");
  await page.getByTestId("save").click();
  await expect(page.getByTestId("prompt-problem")).toContainText("50 versions");
  await page.getByTestId("drop-oldest").click();
  await accessible(page);
  await fits(page);
  await page.getByTestId("drop-oldest-cancel").click();
  await expect(page.getByTestId("card")).toContainText("50 versions");
  await page.getByTestId("drop-oldest").click();
  await page.getByTestId("drop-oldest-confirm").click();
  await expect(page.getByTestId("card")).toContainText("40 versions");
  await page.getByTestId("save").click();
  await expect(page.getByTestId("card")).toContainText("41 versions");
});

test("works without storage and still exports", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
  });
  await openApp(page);
  await expect(page.getByTestId("memory-only")).toBeVisible();
  await page.getByTestId("examples").click();
  await page.getByTestId("select-shown").click();
  const downloading = page.waitForEvent("download");
  await page.getByTestId("export").click();
  expect((await readDownload(await downloading)).prompts).toHaveLength(8);
});

for (const view of ["use", "edit", "history"] as const) {
  test("fits 320 px with touch targets of 44 px, " + view, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openApp(page);
    await page.getByTestId("examples").click();
    const long = "Titre" + "sansespace".repeat(11);
    await createPrompt(page, long, "{{variable}} " + "a".repeat(400));
    await page.getByTestId("view-" + view).click();
    await accessible(page);
    await fits(page);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main select, main input, main summary")]
        .map((element) => element.closest("label.pick") ?? element)
        .map((element) => ({ box: element.getBoundingClientRect(), html: element.outerHTML }))
        .filter(({ box }) => box.width > 0 && (box.height < 43.9 || box.width < 43.9))
        .map(({ html }) => html.slice(0, 120)),
    );
    expect(small).toEqual([]);
  });
}
