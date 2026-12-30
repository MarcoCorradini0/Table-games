/** Apre una finestra dall'alto: da solo il browser andrebbe al primo pulsante, anche se sta in fondo. */
export function modal(dialog: HTMLDialogElement): void {
  dialog.tabIndex = -1
  dialog.showModal()
  dialog.focus()
  dialog.scrollTop = 0
}
