import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser } from "@xmldom/xmldom";
import parserModule from "../../src/parser.js";

const { parseFluxoXml, NODES_SHAPES } = parserModule;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");

function parseXml(xmlString) {
  return new DOMParser().parseFromString(xmlString, "text/xml");
}

test("extrai nós e formatos esperados de um fluxo jBPM simples", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <process-definition name="Fluxo Exemplo">
      <start-state name="Início">
        <transition to="Decisão" name="Decisão"/>
      </start-state>
      <decision name="Decisão">
        <transition to="Tarefa" name="Sim"/>
        <transition to="Término" name="Não"/>
      </decision>
      <task-node name="Tarefa">
        <transition to="Término" name="Término"/>
      </task-node>
      <end-state name="Término"/>
    </process-definition>`;

  const result = parseFluxoXml(parseXml(xml));

  assert.equal(result.nodes.length, 4);
  assert.equal(result.edges.length, 4);
  assert.deepEqual(result.missingTargets, []);

  const byLabel = Object.fromEntries(result.nodes.map((n) => [n.label, n]));
  assert.equal(byLabel["Início"].shape, NODES_SHAPES["start-state"]);
  assert.equal(byLabel["Decisão"].shape, NODES_SHAPES["decision"]);
  assert.equal(byLabel["Tarefa"].shape, NODES_SHAPES["task-node"]);
  assert.equal(byLabel["Término"].shape, NODES_SHAPES["end-state"]);

  const labeledEdges = result.edges.filter((e) => e.label);
  assert.deepEqual(
    labeledEdges.map((e) => e.label),
    ["Sim", "Não"]
  );
});

test("registra destinos ausentes em missingTargets sem lançar exceção", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <process-definition name="Incompleto">
      <start-state name="Início">
        <transition to="Inexistente" name="Ir"/>
      </start-state>
    </process-definition>`;

  const result = parseFluxoXml(parseXml(xml));

  assert.equal(result.nodes.length, 1);
  assert.equal(result.edges.length, 1);
  assert.equal(result.edges[0].to, undefined);
  assert.deepEqual(result.missingTargets, ["Inexistente"]);
});

test("faz parsing do fluxo de exemplo ANPREV.fluxo.xml", () => {
  const xmlPath = path.join(ROOT_DIR, "dist", "ANPREV.fluxo.xml");
  const xmlContent = fs.readFileSync(xmlPath, "utf8");
  const result = parseFluxoXml(parseXml(xmlContent));

  assert.ok(result.nodes.length > 10, "esperava mais de 10 nós no fluxo ANPREV");
  assert.ok(result.edges.length > 10, "esperava mais de 10 transições no fluxo ANPREV");
  assert.ok(result.nodes.some((n) => n.label === "Início" && n.shape === "circle"));
});

test("lança erro para documento XML inválido", () => {
  assert.throws(() => parseFluxoXml(null), /Documento XML inválido/);
});
