import { useState } from "react";
import { useLocale } from "../i18n/context";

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
  if (!asking) {
    return (
      <button
        data-testid={testId}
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
        data-testid={testId + "-confirm"}
        onClick={() => {
          setAsking(false);
          action();
        }}
      >
        {t.confirm}
      </button>
      <button
        data-testid={testId + "-cancel"}
        autoFocus
        onClick={() => {
          setAsking(false);
        }}
      >
        {t.cancel}
      </button>
    </div>
  );
}
