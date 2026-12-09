import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";
import { createStaticServer } from "../../scripts/serve.mjs";

function resolveChromiumExecutable() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const candidates = ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"];
  return candidates.find((p) => fs.existsSync(p));
}

test("carrega o editor Monaco, renderiza o grafo ANPREV e atualiza ao editar XML", async () => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/dist/pje-visualizar-fluxo.html`;

  const executablePath = resolveChromiumExecutable();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(url, { waitUntil: "networkidle" });

    // Aguarda o editor Monaco e a primeira renderização do grafo
    await page.waitForFunction(
      () => Boolean(window.__pjeEditor && window.__pjeFluxoState && window.__pjeFluxoState.nodeCount > 0),
      { timeout: 15000 }
    );

    const initialState = await page.evaluate(() => window.__pjeFluxoState);
    assert.ok(initialState.nodeCount > 10, `Esperava > 10 nós, obteve ${initialState.nodeCount}`);
    assert.ok(initialState.edgeCount > 10, `Esperava > 10 transições, obteve ${initialState.edgeCount}`);

    // Verifica que o canvas do vis-network foi renderizado
    const canvasBox = await page.locator("#graph canvas").boundingBox();
    assert.ok(canvasBox && canvasBox.width > 200 && canvasBox.height > 200, "Canvas do grafo deve estar visível");

    // Edita o XML no Monaco Editor para um fluxo simples e clica em Atualizar
    const customXml = `<?xml version="1.0" encoding="UTF-8"?>
<process-definition xmlns="urn:jbpm.org:jpdl-3.2" name="Fluxo E2E">
  <start-state name="Início">
    <transition to="Análise" name="Iniciar"/>
  </start-state>
  <task-node name="Análise">
    <transition to="Fim" name="Concluir"/>
  </task-node>
  <end-state name="Fim"/>
</process-definition>`;

    await page.evaluate((xml) => {
      window.__pjeEditor.setValue(xml);
    }, customXml);

    await page.click("#btn-atualizar");

    await page.waitForFunction(
      () => window.__pjeFluxoState && window.__pjeFluxoState.nodeCount === 3,
      { timeout: 10000 }
    );

    const updatedState = await page.evaluate(() => window.__pjeFluxoState);
    assert.equal(updatedState.nodeCount, 3);
    assert.equal(updatedState.edgeCount, 2);

    const statusText = await page.locator("#status").textContent();
    assert.match(statusText || "", /3 nós · 2 transições/);
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser.close();
    server.close();
  }
});
