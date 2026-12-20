export function hasChanges() {
  return !!document.querySelector('[data-unsaved="true"]');
}