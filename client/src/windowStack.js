let topLayer = 4100;

export function raiseWindow(panel) {
  const layer = panel.closest('.club-overlay,.eq-modal-overlay,.trainer-modal-overlay,.admin-login-overlay') || panel;
  layer.style.zIndex = String(++topLayer);
}
