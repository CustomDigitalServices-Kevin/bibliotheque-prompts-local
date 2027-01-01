import { useLocale } from "../i18n/context";
import { focusContent } from "../ui/focus";
import type { Studio } from "../ui/useStudio";
import { ConfirmButton } from "./ConfirmButton";

export function PromptProblem({ studio, id }: { studio: Studio; id: string }) {
  const { t } = useLocale();
  const problem = studio.problem?.id === id ? studio.problem.code : null;
  const overwrite = problem === "conflict" || problem === "gone";
  return (
    <div role="alert">
      {problem && (
        <div className="warning" data-testid="prompt-problem">
          <p>{t.problems[problem]}</p>
          <div className="actions">
            {overwrite && studio.drafts.has(id) && (
              <button
                data-testid="keep-mine"
                onClick={() => {
                  focusContent();
                  studio.save(id, true);
                }}
              >
                {problem === "conflict" ? t.keepMine : t.saveAgain}
              </button>
            )}
            {problem === "conflict" && (
              <button
                data-testid="take-other"
                onClick={() => {
                  focusContent();
                  studio.discard(id);
                }}
              >
                {t.takeOther}
              </button>
            )}
            {problem === "versions" && (
              <ConfirmButton
                testId="drop-oldest"
                label={t.dropOldest}
                question={t.dropQuestion}
                action={() => {
                  studio.dropOldest(id);
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
