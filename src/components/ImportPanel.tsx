import { useRef, useState } from "react";
import { LIMITS, type Prompt } from "../core/model";
import { type FileProblem, readLibraryFile } from "../core/transfer";
import { useLocale } from "../i18n/context";
import { format } from "../i18n/format";
import type { Studio } from "../ui/useStudio";
import { ImportPreview } from "./ImportPreview";

type Loaded =
  { ok: true; prompts: Prompt[] } | { ok: false; problem: FileProblem | { code: "read" } };

async function load(file: File): Promise<Loaded> {
  // Checked before reading: a huge file never reaches memory.
  if (file.size > LIMITS.fileBytes) return { ok: false, problem: { code: "size" } };
  try {
    return readLibraryFile(new Uint8Array(await file.arrayBuffer()));
  } catch {
    return { ok: false, problem: { code: "read" } };
  }
}

function Problem({ problem }: { problem: Extract<Loaded, { ok: false }>["problem"] }) {
  const { t } = useLocale();
  const text = t.fileProblems[problem.code];
  return (
    <p className="warning" data-testid="import-problem">
      {problem.code === "prompt"
        ? format(text, { position: problem.position, reason: t.reasons[problem.reason] })
        : text}
    </p>
  );
}

export function ImportPanel({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const [loaded, setLoaded] = useState<{ order: number; result: Loaded } | null>(null);
  const order = useRef(0);
  async function choose(file: File) {
    studio.setNotice(null);
    const mine = (order.current += 1);
    const result = await load(file);
    // A later choice wins, even when an earlier file ends last.
    if (mine === order.current) setLoaded({ order: mine, result });
  }
  const result = loaded?.result;
  return (
    <section aria-labelledby="import">
      <h2 id="import">{t.importTitle}</h2>
      <label>
        {t.importFile}
        <input
          type="file"
          accept=".json,application/json"
          data-testid="import-file"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            if (file) void choose(file);
            // The same file can then be chosen again.
            event.target.value = "";
          }}
        />
      </label>
      <div role="alert">{result && !result.ok && <Problem problem={result.problem} />}</div>
      {result?.ok && (
        <ImportPreview
          key={loaded?.order}
          studio={studio}
          prompts={result.prompts}
          close={() => {
            setLoaded(null);
          }}
        />
      )}
    </section>
  );
}
