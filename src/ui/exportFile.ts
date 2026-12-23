import type { Prompt } from "../core/model";
import { serialize } from "../core/transfer";
import { downloadText } from "./download";

export function exportPrompts(name: string, prompts: readonly Prompt[]) {
  const now = new Date();
  // The Swedish format is year-month-day, in local time.
  downloadText(
    `${name}-${now.toLocaleDateString("sv")}.json`,
    serialize(prompts),
    "application/json",
  );
}
