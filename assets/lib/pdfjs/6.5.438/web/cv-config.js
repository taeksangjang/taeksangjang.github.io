/* Site-specific PDF.js configuration; keep the upstream renderer unchanged. */
(() => {
  function configure(event) {
    if (event.detail?.source !== window) return;
    const options = window.PDFViewerApplicationOptions;
    options.set("disablePreferences", true);
    options.set("defaultUrl", "");
    options.set("defaultZoomValue", "page-width");
    options.set("enableScripting", false);
    options.set("annotationEditorMode", -1);
    const main = document.getElementById("mainContainer");
    main.setAttribute("role", "main");
    main.setAttribute("aria-label", "CV document");
    document.removeEventListener("webviewerloaded", configure);
    try {
      parent.document.removeEventListener("webviewerloaded", configure);
    } catch {
      // A standalone viewer still receives the event in its own document.
    }
  }
  document.addEventListener("webviewerloaded", configure);
  if (parent !== window) {
    try {
      parent.document.addEventListener("webviewerloaded", configure);
    } catch {
      // PDF.js falls back to dispatching locally for a cross-origin parent.
    }
  }
})();
