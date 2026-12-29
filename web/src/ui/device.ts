/**
 * Safari su iPhone, non l'app installata. Li' l'app sulla schermata Home ha una memoria tutta sua:
 * un link aperto da un messaggio finisce in Safari e non nell'app.
 */
export const inIPhoneBrowser =
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches
