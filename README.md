# PJe Fluxo

Visualizador e editor interativo de fluxos **jBPM XML** do **PJe (Processo Judicial Eletrônico)** utilizando **Monaco Editor** e **vis-network**.

Permite editar a definição XML de um fluxo processual e visualizar instantaneamente seus nós (`start-state`, `decision`, `node`, `process-state`, `task-node` e `end-state`) e transições em forma de grafo interativo.

![Demonstração do PJe Fluxo](docs/demo.gif)

## Funcionalidades

- **Editor XML com destaque de sintaxe** (Monaco Editor) pré-carregado com o exemplo real `ANPREV.fluxo.xml`.
- **Visualização em grafo interativo** (vis-network) com formatos distintos por tipo de nó:
  - `start-state` / `end-state`: círculo
  - `decision`: elipse
  - `node` / `process-state` / `task-node`: caixa
- **Atualização sob demanda** clicando em **Atualizar** após editar o XML.
- **Testes automatizados** (unitários do parser XML + teste E2E com Playwright).
- **Verificação de segredos** com **Gitleaks**.
- **Automação com mise** para desenvolvimento, testes, segurança e geração de capturas de tela/GIF.

## Pré-requisitos

- [mise](https://mise.jdx.dev/) (gerencia Node.js e Gitleaks automaticamente)
- Chromium/Chrome instalado (ou instalado via Playwright) e `ffmpeg` (para geração do GIF)

## Como usar

1. Instale as ferramentas e dependências:

```bash
mise trust
mise install
mise run install
```

2. Inicie o servidor local:

```bash
mise run dev
```

3. Acesse [http://127.0.0.1:8080](http://127.0.0.1:8080) no navegador.

## Comandos `mise`

| Comando | Descrição |
| --- | --- |
| `mise run install` | Instala as dependências npm |
| `mise run dev` | Inicia o servidor local em `http://127.0.0.1:8080` |
| `mise run test` | Executa todos os testes (unitários e E2E) |
| `mise run test:unit` | Executa apenas os testes unitários do parser XML |
| `mise run test:e2e` | Executa apenas o teste end-to-end com Playwright |
| `mise run gitleaks` | Executa a varredura de segredos com Gitleaks |
| `mise run screenshot` | Gera a captura de tela em `docs/screenshot.png` |
| `mise run gif` | Gera o GIF animado de demonstração em `docs/demo.gif` |
| `mise run media` | Gera tanto a captura de tela quanto o GIF |

## Estrutura do projeto

```text
pje-fluxo/
├── .github/workflows/ci.yml       # Pipeline de CI/CD (Gitleaks, testes unitários e E2E)
├── .gitleaks.toml                 # Configuração do Gitleaks
├── dist/
│   ├── ANPREV.fluxo.js            # Exemplo de fluxo jBPM embutido no navegador
│   ├── ANPREV.fluxo.xml           # Exemplo de fluxo jBPM em XML
│   └── pje-visualizar-fluxo.html  # Aplicação principal
├── docs/
│   ├── demo.gif                   # GIF de demonstração gerado via mise
│   └── screenshot.png             # Captura de tela gerada via mise
├── scripts/
│   ├── generate-media.mjs         # Script de geração de screenshot e GIF
│   └── serve.mjs                  # Servidor HTTP local sem dependências externas
├── src/
│   └── parser.js                  # Parser jBPM XML -> nós e arestas do grafo
├── tests/
│   ├── unit/parser.test.mjs       # Testes unitários do parser
│   └── e2e/app.spec.mjs           # Teste E2E no navegador headless
├── index.html                     # Redirecionamento para a aplicação
├── mise.toml                      # Ferramentas e tarefas do mise
└── package.json
```

## Licença

Distribuído sob a licença Apache-2.0. Veja [LICENSE](LICENSE) para mais informações.
