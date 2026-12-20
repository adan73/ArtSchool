import "./pageMotion.css";

// Target content, leaving navigation, fixed overlays and interactive canvases alone.
const targets = [
  ".opening-copy", ".opening-art", ".studio-page > h1", ".studio-totals > div",
  ".home-announcement", ".home-slider", ".classes-box", ".artists-section",
  ".home-news-section", ".events-section", ".store-preview", ".footer-content",
  ".classes-header", ".schedule-heading", ".weekly-calendar",
  ".class-details-heading", ".class-detail", ".signup-success",
  ".Artists-header", ".Artists-box", ".Artists-empty",
  ".events-header", ".events-empty", ".news-header", ".news-box", ".news-empty",
  ".students-intro", ".students-years", ".students-book-header", ".students-gallery-header",
  ".students-card", ".students-empty", ".students-upload", ".students-management-scroll",
  ".auth-card", ".auth-panel", ".auth-art-content",
  ".pf-identity", ".pf-body > .pf-row", ".pf-body > h2", ".pf-body > form",
  ".pf-grid > div", ".pf-body > article",
  ".home-editor > h1", ".home-editor fieldset > section",
  ".artists-host-header", ".artists-host-panel", ".artists-host-card",
  ".news-host-header", ".news-host-form-panel", ".news-host-item",
  ".classes-host-header", ".classes-host-stat", ".classes-host-form-panel", ".classes-host-item",
  ".class-requests-page-header", ".class-requests-stat", ".class-requests-toolbar",
  ".class-requests-table-scroll", ".roster-top", ".class-roster article", ".class-roster form",
].join(",");

export function startPageMotion(root: HTMLElement) {
  if (!("IntersectionObserver" in window)) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      const node = entry.target;
      if (!entry.isIntersecting || !node.isConnected || !node.hasAttribute("data-enter-wait")) continue;
      visible.unobserve(node);
      node.removeAttribute("data-enter-wait");
      // Keep the last item responsive even when a long list appears at once.
      node.setAttribute("data-enter", String(Math.min(order++, 3)));
    }
  });

  function watch(node: Element) {
    if (node.matches(":focus-within") || node.hasAttribute("data-enter") || node.hasAttribute("data-enter-wait")) return;
    node.setAttribute("data-enter-wait", "");
    visible.observe(node);
  }

  // React also mounts cards after API responses, filters and host view changes.
  const changes = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (!(node instanceof Element) || node.isConnected) continue;
        visible.unobserve(node);
        node.removeAttribute("data-enter-wait");
        node.querySelectorAll("[data-enter-wait]").forEach(child => {
          visible.unobserve(child);
          child.removeAttribute("data-enter-wait");
        });
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element) || !node.isConnected) continue;
        if (node.matches(targets)) watch(node);
        node.querySelectorAll(targets).forEach(watch);
      }
    }
  });

  // A focused control must stay still, including when it later loses focus.
  function finishOnFocus(event: FocusEvent) {
    if (!(event.target instanceof Element)) return;
    const node = event.target.closest("[data-enter-wait], [data-enter]");
    if (!node) return;
    visible.unobserve(node);
    node.removeAttribute("data-enter-wait");
    node.setAttribute("data-enter", "done");
  }

  function stop() {
    root.removeEventListener("focusin", finishOnFocus);
    changes.disconnect();
    visible.disconnect();
    root.querySelectorAll("[data-enter-wait]").forEach(node => node.removeAttribute("data-enter-wait"));
  }

  function syncPreference() {
    if (reduced.matches) stop();
    else {
      root.addEventListener("focusin", finishOnFocus);
      changes.observe(root, { childList: true, subtree: true });
    }
  }

  syncPreference();
  reduced.addEventListener("change", syncPreference);
  if (import.meta.hot) import.meta.hot.dispose(() => {
    stop();
    reduced.removeEventListener("change", syncPreference);
  });
}