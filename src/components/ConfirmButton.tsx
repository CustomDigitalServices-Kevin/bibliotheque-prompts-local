import { useState } from "react";
import { useLocale } from "../i18n/context";
import { focusContent } from "../ui/focus";

interface Props {
  label: string;
  question: string;
  testId: string;
  action: () => void;
}

/** For what cannot be undone. The question replaces the button, in the same place. */
export function ConfirmButton({ label, question, testId, action }: Props) {
  const { t } = useLocale();
  const [asking, setAsking] = useState(false);
  const [declined, setDeclined] = useState(false);
  if (!asking) {
    return (
      <button
        data-testid={testId}
        autoFocus={declined}
        onClick={() => {
          setAsking(true);
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <div className="actions" role="group" aria-label={question}>
      <p>{question}</p>
      <button
        data-testid={testId + "-cancel"}
        autoFocus
        onClick={() => {
          setDeclined(true);
          setAsking(false);
        }}
      >
        {t.cancel}
      </button>
      <button
        data-testid={testId + "-confirm"}
        onClick={(event) => {
          // The second half of a double click on the first button is not an answer.
          if (event.detail > 1) return;
          focusContent();
          setAsking(false);
          action();
        }}
      >
        {t.confirm}
      </button>
    </div>
  );
}
