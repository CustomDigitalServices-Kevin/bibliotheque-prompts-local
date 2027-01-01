/** For a button that goes away once used: the keyboard stays near what it changed. */
export function focusContent() {
  const target = document.getElementById("prompt") ?? document.getElementById("library");
  target?.focus({ preventScroll: true });
}
