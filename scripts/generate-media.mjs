import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createStaticServer } from "./serve.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT_DIR, "docs");

function resolveChromiumExecutable() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const candidates = ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"];
  return candidates.find((p) => fs.existsSync(p));
}

const DEMO_XML_1 = `<?xml version="1.0" encoding="UTF-8"?>
<process-definition xmlns="urn:jbpm.org:jpdl-3.2" name="Exemplo PJe">
  <start-state name="Início">
    <transition to="Análise de Prevenção" name="Análise de Prevenção"/>
  </start-state>
  <task-node name="Análise de Prevenção">
    <transition to="Há Prevenção?" name="Avaliar"/>
  </task-node>
  <decision name="Há Prevenção?">
    <transition to="Redistribuir" name="Sim"/>
    <transition to="Seguir Tramitação" name="Não"/>
  </decision>
  <task-node name="Redistribuir">
    <transition to="Término" name="Término"/>
  </task-node>
  <task-node name="Seguir Tramitação">
    <transition to="Término" name="Término"/>
  </task-node>
  <end-state name="Término"/>
</process-definition>`;

const DEMO_XML_2 = `<?xml version="1.0" encoding="UTF-8"?>
<process-definition xmlns="urn:jbpm.org:jpdl-3.2" name="Exemplo PJe">
  <start-state name="Início">
    <transition to="Análise de Prevenção" name="Análise de Prevenção"/>
  </start-state>
  <task-node name="Análise de Prevenção">
    <transition to="Há Prevenção?" name="Avaliar"/>
  </task-node>
  <decision name="Há Prevenção?">
    <transition to="Redistribuir" name="Sim"/>
    <transition to="Intimação" name="Não"/>
  </decision>
  <task-node name="Redistribuir">
    <transition to="Término" name="Término"/>
  </task-node>
  <task-node name="Intimação">
    <transition to="Seguir Tramitação" name="Ciência"/>
  </task-node>
  <task-node name="Seguir Tramitação">
    <transition to="Término" name="Término"/>
  </task-node>
  <end-state name="Término"/>
</process-definition>`;

async function withAppPage(fn) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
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
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForFunction(
      () => Boolean(window.__pjeEditor && window.__pjeFluxoState && window.__pjeFluxoState.stabilized),
      { timeout: 20000 }
    );
    await page.waitForTimeout(400);
    await fn(page);
  } finally {
    await browser.close();
    server.close();
  }
}

async function generateScreenshot() {
  const outPath = path.join(DOCS_DIR, "screenshot.png");
  await withAppPage(async (page) => {
    await page.screenshot({ path: outPath });
  });
  console.log(`Screenshot gerado em ${outPath}`);
}

async function generateGif() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pje-fluxo-gif-"));
  const outPath = path.join(DOCS_DIR, "demo.gif");
  const palettePath = path.join(tmpDir, "palette.png");
  const concatListPath = path.join(tmpDir, "frames.txt");
  const frames = [];

  async function captureFrame(page, durationSec) {
    const idx = String(frames.length + 1).padStart(3, "0");
    const framePath = path.join(tmpDir, `frame-${idx}.png`);
    await page.screenshot({ path: framePath });
    frames.push({ path: framePath, duration: durationSec });
  }

  try {
    await withAppPage(async (page) => {
      // 1. Estado inicial com o fluxo completo ANPREV
      await captureFrame(page, 2.0);

      // 2. Edita o XML no Monaco Editor
      await page.evaluate((xml) => {
        window.__pjeEditor.setValue(xml);
      }, DEMO_XML_1);
      await page.waitForTimeout(300);
      await captureFrame(page, 1.0);

      // 3. Destaca e clica no botão Atualizar
      await page.hover("#btn-atualizar");
      await captureFrame(page, 0.4);
      await page.click("#btn-atualizar");
      await page.waitForFunction(
        () => window.__pjeFluxoState && window.__pjeFluxoState.nodeCount === 6 && window.__pjeFluxoState.stabilized,
        { timeout: 15000 }
      );
      await page.waitForTimeout(400);
      await captureFrame(page, 2.2);

      // 4. Adiciona um novo nó (Intimação) e atualiza novamente
      await page.evaluate((xml) => {
        window.__pjeEditor.setValue(xml);
      }, DEMO_XML_2);
      await page.waitForTimeout(300);
      await captureFrame(page, 1.0);

      await page.click("#btn-atualizar");
      await page.waitForFunction(
        () => window.__pjeFluxoState && window.__pjeFluxoState.nodeCount === 7 && window.__pjeFluxoState.stabilized,
        { timeout: 15000 }
      );
      await page.waitForTimeout(400);
      await captureFrame(page, 2.4);
    });

    const concatLines = frames.flatMap((f) => [
      `file '${f.path}'`,
      `duration ${f.duration}`,
    ]);
    // Repete o último frame conforme exigido pelo demuxer concat do ffmpeg
    concatLines.push(`file '${frames[frames.length - 1].path}'`);
    fs.writeFileSync(concatListPath, concatLines.join("\n") + "\n", "utf8");

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concatListPath,
        "-vf",
        "fps=10,scale=960:-1:flags=lanczos,palettegen=stats_mode=diff",
        palettePath,
      ],
      { stdio: "inherit" }
    );

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concatListPath,
        "-i",
        palettePath,
        "-lavfi",
        "fps=10,scale=960:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3",
        outPath,
      ],
      { stdio: "inherit" }
    );

    console.log(`GIF gerado em ${outPath}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const args = new Set(process.argv.slice(2));
if (args.has("--screenshot")) {
  await generateScreenshot();
} else if (args.has("--gif")) {
  await generateGif();
} else {
  await generateScreenshot();
  await generateGif();
}
