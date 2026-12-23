import { useState } from "react";
import { ExportPanel } from "../components/ExportPanel";
import { ImportPanel } from "../components/ImportPanel";
import { LibraryList } from "../components/LibraryList";
import { Notices, StorageStatus } from "../components/Notices";
import { PromptPanel } from "../components/PromptPanel";
import { useStudio } from "./useStudio";
import "./tool.css";

export function Tool() {
  const studio = useStudio();
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  return (
    <>
      <StorageStatus studio={studio} />
      <div className="studio">
        <LibraryList studio={studio} selection={selection} setSelection={setSelection} />
        <PromptPanel studio={studio} />
      </div>
      <div className="transfer">
        <ExportPanel studio={studio} selection={selection} />
        <ImportPanel studio={studio} />
      </div>
      <Notices studio={studio} />
    </>
  );
}
