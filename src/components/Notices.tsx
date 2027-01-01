import { useEffect } from "react";
import { useLocale } from "../i18n/context";
import { count } from "../i18n/format";
import { downloadText } from "../ui/download";
import { exportPrompts } from "../ui/exportFile";
import { focusContent } from "../ui/focus";
import type { Studio } from "../ui/useStudio";
import { ConfirmButton } from "./ConfirmButton";

const NOTICE_DURATION = 6000;

/** Lasting problems of the storage itself, at the top of the page. */
export function StorageStatus({ studio }: { studio: Studio }) {
  const { t, language } = useLocale();
  const { damaged, persistent } = studio;
  if (!persistent) {
    return (
      <p role="alert" className="warning" data-testid="memory-only">
        {t.storage.memory}
      </p>
    );
  }
  if (!damaged) return null;
  return (
    <div role="alert" className="warning" data-testid="damaged">
      <p>
        {damaged.isNewer
          ? t.storage.newer
          : damaged.lost === null
            ? t.storage.damagedAll
            : count(language, t.storage.damagedSome, damaged.lost)}
      </p>
      <div className="actions">
        <button
          data-testid="download-raw"
          onClick={() => {
            downloadText(t.fileName + "-original.txt", damaged.raw);
          }}
        >
          {t.storage.downloadRaw}
        </button>
        {!damaged.isNewer && (
          <ConfirmButton
            testId="repair"
            label={t.storage.repair}
            question={t.storage.repairQuestion}
            action={studio.repairStorage}
          />
        )}
      </div>
    </div>
  );
}

function Failure({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const { failure, setFailure } = studio;
  if (!failure) return null;
  return (
    <div className="toast alert" data-testid="failure">
      <p>{t.storage[failure.code]}</p>
      <div className="actions">
        {"library" in failure && (
          <button
            data-testid="download-change"
            onClick={() => {
              exportPrompts(t.fileName, failure.library);
            }}
          >
            {t.storage.downloadChange}
          </button>
        )}
        <button
          onClick={() => {
            focusContent();
            setFailure(null);
          }}
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}

function Message({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const { notice, setNotice, problem, setProblem, opened, view } = studio;
  // A problem of the open prompt is explained in its editor or its history.
  const shownThere = problem?.id === opened?.id && view !== "use";
  const elsewhere = shownThere ? null : problem;
  // A confirmation leaves by itself, a problem waits.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setNotice((current) => (current === notice ? null : current));
    }, NOTICE_DURATION);
    return () => {
      clearTimeout(timer);
    };
  }, [notice, setNotice]);
  if (!notice && !elsewhere) return null;
  return (
    <div className="toast" data-testid="notice">
      <p>{elsewhere ? t.problems[elsewhere.code] : notice?.text}</p>
      <div className="actions">
        <button
          onClick={() => {
            focusContent();
            setNotice(null);
            if (elsewhere) setProblem(null);
          }}
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}

/** The latest offer first. Using or closing it brings back the one before. */
function Undo({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const offer = studio.offers.at(-1);
  if (!offer) return null;
  return (
    <div className="toast" data-testid="offer">
      <p>{offer.text}</p>
      <div className="actions">
        <button
          key={studio.offers.length}
          data-testid="undo"
          autoFocus={offer.takesFocus}
          onClick={() => {
            if (!offer.undo()) return;
            focusContent();
            studio.dropOffers((item) => item === offer);
          }}
        >
          {t.undo}
        </button>
        <button
          onClick={() => {
            focusContent();
            studio.dropOffers((item) => item === offer);
          }}
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}

/** The live regions exist before their message, so screen readers announce it. */
export function Notices({ studio }: { studio: Studio }) {
  return (
    <div className="toasts">
      <div role="alert">
        <Failure studio={studio} />
      </div>
      <div role="status">
        <Message studio={studio} />
      </div>
      <div role="status">
        <Undo studio={studio} />
      </div>
    </div>
  );
}
