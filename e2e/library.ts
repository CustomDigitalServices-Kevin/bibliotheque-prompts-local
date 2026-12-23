import { readFileSync } from "node:fs";
import type { Download, Page } from "@playwright/test";

export const LIBRARY_KEY = "cds.bibliotheque-prompts.v1.library";

export interface FilePrompt {
  id: string;
  favorite: boolean;
  versions: { savedAt: string; title: string; category: string; text: string }[];
}

export async function readDownload(download: Download) {
  const text = readFileSync(await download.path(), "utf8");
  return { text, prompts: (JSON.parse(text) as { prompts: FilePrompt[] }).prompts };
}

export function libraryText(prompts: unknown[]) {
  return JSON.stringify({ format: "cds-prompt-library", version: 1, prompts });
}

export function filePrompt(id: string, title: string, text: string): FilePrompt {
  const savedAt = "2026-01-05T10:00:00.000Z";
  return { id, favorite: false, versions: [{ savedAt, title, category: "Test", text }] };
}

export async function importText(page: Page, text: string) {
  const buffer = Buffer.from(text);
  await page
    .getByTestId("import-file")
    .setInputFiles({ name: "prompts.json", mimeType: "application/json", buffer });
}

export async function createPrompt(page: Page, title: string, text: string) {
  await page.getByTestId("new").click();
  await page.getByTestId("edit-title").fill(title);
  await page.getByTestId("edit-text").fill(text);
  await page.getByTestId("save").click();
}

export const storedLibrary = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY);
