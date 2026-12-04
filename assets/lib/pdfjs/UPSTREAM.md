# PDF.js

Mozilla PDF.js legacy generic viewer, version **6.5.438**, hosted locally for the CV.

- Release: https://github.com/mozilla/pdf.js/releases/tag/v6.5.438
- Archive: `pdfjs-6.5.438-legacy-dist.zip`
- Archive SHA-256: `55138aa33b5f1f6f68809895338b947f395f344eb6381d424b2420d6daa6a844`
- License: Apache-2.0; the release's LICENSE and embedded notices are retained.

Runtime files are copied from the verified official archive. Source maps and the
sample PDF are omitted. The versioned directory prevents API/worker cache mismatches.

Local changes to `web/viewer.html`: CV title, default English language, mobile zoom
enabled, same-origin connections, and links to `cv-config.js` and `cv-theme.css`.
Those two files configure a read-only, scripting-disabled viewer and apply the CV
skin. The upstream renderer, worker, localization and viewer modules are unchanged.
The configuration labels the viewer's main landmark separately from the CV page.
It also provides visible labels for the page number and zoom fields.

`jekyll-minifier.exclude` must include `assets/lib/pdfjs/**`: its CSS compressor
does not preserve the viewer's modern styles. Every build runs
`python3 bin/check-pdfjs-build.py --restore` after all asset processors to copy the
bundle verbatim and enforce byte-for-byte preservation of its runtime assets.
Running without `--restore` checks the built files without modifying them.

On an upgrade, verify Mozilla's release digest, extract the complete matching
legacy build, reapply these changes, update the iframe version in the CV layout,
and run the CV browser and accessibility checks. Never mix worker/API versions.
