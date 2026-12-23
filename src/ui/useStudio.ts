import { useLocale } from "../i18n/context";
import { draftActions } from "./draftActions";
import { libraryActions } from "./libraryActions";
import { useStudioState } from "./studioState";

export function useStudio() {
  const { t, language } = useLocale();
  const state = useStudioState();
  return { ...state, ...draftActions(state, t), ...libraryActions(state, t, language) };
}

export type Studio = ReturnType<typeof useStudio>;
