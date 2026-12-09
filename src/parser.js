(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PjeFluxoParser = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var NODES_SHAPES = {
    "start-state": "circle",
    decision: "ellipse",
    node: "box",
    "process-state": "box",
    "task-node": "box",
    "end-state": "circle",
  };

  var NODE_TAGS = [
    "start-state",
    "decision",
    "node",
    "process-state",
    "task-node",
    "end-state",
  ];

  function parseFluxoXml(xmlDoc) {
    if (!xmlDoc || typeof xmlDoc.getElementsByTagName !== "function") {
      throw new Error("Documento XML inválido.");
    }

    var parserErrors = xmlDoc.getElementsByTagName("parsererror");
    if (parserErrors && parserErrors.length > 0) {
      throw new Error("Erro ao fazer parsing do XML.");
    }

    var graphElements = [];
    NODE_TAGS.forEach(function (tag) {
      var list = Array.from(xmlDoc.getElementsByTagName(tag));
      graphElements = graphElements.concat(list);
    });

    var id = 1;
    var nodeMap = Object.create(null);
    var elementIds = new Map();

    var nodes = graphElements.map(function (el) {
      var nodeId = id++;
      var label = el.getAttribute("name") || "";
      var tagName = el.tagName;
      elementIds.set(el, nodeId);
      nodeMap[label] = nodeId;
      return {
        id: nodeId,
        label: label,
        shape: NODES_SHAPES[tagName] || "box",
        type: tagName,
      };
    });

    var edges = [];
    var missingTargets = [];

    graphElements.forEach(function (el) {
      var fromId = elementIds.get(el);
      var transitions = Array.from(el.getElementsByTagName("transition"));
      transitions.forEach(function (transition) {
        var toName = transition.getAttribute("to");
        var edgeName = transition.getAttribute("name");
        var edge = {
          from: fromId,
          arrows: {
            to: {
              enabled: true,
              type: "arrow",
            },
          },
        };

        if (toName && Object.prototype.hasOwnProperty.call(nodeMap, toName)) {
          edge.to = nodeMap[toName];
        } else {
          missingTargets.push(toName);
        }

        if (edgeName && edgeName !== toName) {
          edge.label = edgeName;
        }

        edges.push(edge);
      });
    });

    return {
      nodes: nodes,
      edges: edges,
      missingTargets: missingTargets,
    };
  }

  return {
    NODES_SHAPES: NODES_SHAPES,
    NODE_TAGS: NODE_TAGS,
    parseFluxoXml: parseFluxoXml,
  };
});
