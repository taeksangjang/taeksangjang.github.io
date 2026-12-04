const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

async function main() {
  const manifest = JSON.parse(fs.readFileSync("_data/cv_preview.json", "utf8"));
  const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  const origin = process.env.CV_SITE_URL || "http://127.0.0.1:8081";
  fs.mkdirSync("browser-qa", { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  let currentPage;
  let currentName;
  try {
    for (const [name, width, height] of [
      ["desktop", 1280, 900],
      ["mobile", 390, 844],
    ]) {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: name === "mobile", colorScheme: "light" });
      const page = await context.newPage();
      currentPage = page;
      currentName = name;
      await page.goto(`${origin}/cv/`, { waitUntil: "domcontentloaded" });
      const iframe = await page.locator("#cv-pdf-viewer").elementHandle();
      const frame = await iframe.contentFrame();
      await frame.waitForFunction(() => window.PDFViewerApplication?.pdfDocument?.numPages === 2, null, { timeout: 30000 });
      await frame.locator('.page[data-page-number="1"] .textLayer span').first().waitFor();
      const input = frame.locator("#pageNumber");
      await input.fill("2");
      await input.press("Enter");
      await frame.waitForFunction(() => PDFViewerApplication.page === 2);
      await frame.waitForFunction(() => {
        const pageView = PDFViewerApplication.pdfViewer.getPageView(1);
        const pageBounds = pageView.div.getBoundingClientRect();
        const viewerBounds = document.getElementById("viewerContainer").getBoundingClientRect();
        return pageView.renderingState === 3 && pageBounds.bottom > viewerBounds.top && pageBounds.top < viewerBounds.bottom;
      });
      await frame.locator('.page[data-page-number="2"] .textLayer span').first().waitFor();
      await frame.evaluate(() => {
        PDFViewerApplication.pdfViewer.currentScaleValue = "1";
      });
      await frame.waitForFunction(() => PDFViewerApplication.pdfViewer.currentScale === 1);
      const initialScale = 1;
      const zoom = frame.locator("#zoomInButton");
      if (await zoom.isVisible()) {
        await zoom.click();
        await frame.waitForFunction((scale) => PDFViewerApplication.pdfViewer.currentScale > scale, initialScale);
      }
      await frame.locator("#viewFindButton").click();
      await frame.locator("#findInput").fill("Teaching");
      await frame.locator("#findInput").press("Enter");
      await frame.waitForFunction(() => PDFViewerApplication.findController.pageMatches.some((matches) => matches?.length));
      await frame.locator("#findInput").press("Escape");
      await frame.evaluate(() => {
        PDFViewerApplication.pdfViewer.currentScaleValue = "page-width";
        PDFViewerApplication.page = 1;
      });
      await frame.waitForFunction(() => PDFViewerApplication.pdfViewer.getPageView(0).renderingState === 3);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(
        await page.evaluate(() => {
          const viewer = document.getElementById("cv-pdf-viewer").getBoundingClientRect();
          const footer = document.querySelector("footer").getBoundingClientRect();
          return footer.top < viewer.bottom && footer.bottom > viewer.top;
        }),
        false,
        "Footer must not cover the PDF viewer"
      );
      const pdf = await context.request.get(`${origin}/assets/pdf/Jang_Taeksang_CV.pdf`);
      assert.equal(pdf.status(), 200);
      assert.equal(
        crypto
          .createHash("sha256")
          .update(await pdf.body())
          .digest("hex"),
        manifest.pdf_sha256
      );
      await frame.evaluate(axeSource);
      await page.evaluate(axeSource);
      const frameAudit = await frame.evaluate(() => axe.run(document));
      assert.deepEqual(
        frameAudit.violations.map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) })),
        []
      );
      const pageAudit = await page.evaluate(() => axe.run(document));
      assert.deepEqual(
        pageAudit.violations.map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) })),
        []
      );
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join("browser-qa", `${name}.png`), fullPage: true });
      await page.locator(".cv-text summary").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".cv-text").evaluate((element) => element.open), true);
      const normalize = (value) => value.replace(/\s+/g, " ").trim();
      const transcript = await page.locator(".cv-text-content").allTextContents();
      assert.deepEqual(
        transcript.map(normalize),
        manifest.pages.map((item) => normalize(item.text))
      );
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      console.log(`${name}: PDF renders with selectable text; page navigation, search, zoom, transcript, PDF integrity and accessibility pass.`);
      await context.close();
    }
  } catch (error) {
    if (currentPage && !currentPage.isClosed()) {
      await currentPage.screenshot({ path: path.join("browser-qa", `${currentName}-failure.png`), fullPage: true });
      const viewer = currentPage.frames().find((frame) => frame.url().includes("/web/viewer.html"));
      if (viewer) {
        console.error(
          await viewer.evaluate(() => ({
            currentPage: window.PDFViewerApplication?.page,
            pages: [0, 1].map((index) => {
              const pageView = window.PDFViewerApplication?.pdfViewer?.getPageView(index);
              return { index, state: pageView?.renderingState, bounds: pageView?.div.getBoundingClientRect().toJSON() };
            }),
            viewerBounds: document.getElementById("viewerContainer")?.getBoundingClientRect().toJSON(),
          }))
        );
      }
    }
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
