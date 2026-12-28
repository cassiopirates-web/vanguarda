import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("só remove imagens autorizadas, dentro do projeto e com cópia íntegra", (t) => {
  const temp = realpathSync(tmpdir());
  const raiz = mkdtempSync(join(temp, "favicon-"));
  t.after(() => {
    assert.equal(dirname(realpathSync(raiz)), temp);
    rmSync(raiz, { recursive: true });
  });
  const app = join(raiz, "ícones", "src", "app");
  const vizinho = join(raiz, "icones", "src", "app");
  for (const dir of [app, vizinho]) mkdirSync(dir, { recursive: true });
  const arquivo = join(app, "icon.svg");
  const outro = join(vizinho, "icon.svg");
  writeFileSync(arquivo, "original");
  writeFileSync(outro, "vizinho");
  writeFileSync(join(raiz, "simbolo.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="30"/></svg>');

  function gerar(status, remover = false, falha = false) {
    const script = fileURLToPath(new URL("./favicon.mjs", import.meta.url));
    const args = [script, "gerar", "--projeto", "ícones", "--prancha", "saida",
      "--simbolo", "simbolo.svg", "--fundo", "#000000", "--cor", "#ffffff"];
    if (remover) args.push("--remover-antigos");
    if (falha) args.unshift("--require", "./falha.cjs");
    const r = spawnSync(process.execPath, args, {
      cwd: raiz, encoding: "utf8", env: { ...process.env, NODE_PATH: resolve("node_modules") },
    });
    assert.equal(readFileSync(outro, "utf8"), "vizinho");
    assert.equal(r.status, status, r.error?.message || r.stderr || r.stdout);
  }

  gerar(1);
  assert.deepEqual(readdirSync(app), ["icon.svg"]);
  for (const ext of ["ts", "tsx", "js", "jsx"]) {
    const codigo = join(app, "icon." + ext);
    writeFileSync(codigo, "manual");
    gerar(1, true);
    assert.equal(readFileSync(codigo, "utf8"), "manual");
    renameSync(codigo, join(raiz, "manual." + ext));
  }
  assert.equal(existsSync(join(raiz, "saida")), false);

  // Simula uma cópia corrompida no processo filho, sem alterar o gerador.
  const copia = join(raiz, "saida", "antes", "icon.svg");
  writeFileSync(join(raiz, "falha.cjs"), `
    const fs = require("node:fs"), gravar = fs.writeFileSync;
    fs.writeFileSync = (p, dados, op) =>
      gravar(p, require("node:path").resolve(p) === ${JSON.stringify(copia)} ? "alterada" : dados, op);
    require("node:module").syncBuiltinESMExports();
  `);
  gerar(2, true, true);
  assert.equal(readFileSync(copia, "utf8"), "alterada");
  assert.equal(readFileSync(arquivo, "utf8"), "original");
  gerar(0, true);
  assert.equal(existsSync(arquivo), false);
  assert.equal(readFileSync(join(dirname(copia), "icon.2.svg"), "utf8"), "original");

  renameSync(app, join(raiz, "guardado"));
  symlinkSync(vizinho, app, "junction");
  try { gerar(2, true); } finally { unlinkSync(app); }
});
