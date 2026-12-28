// Gera e valida o ícone de um site Next.js (App Router).
//
//   node favicon.mjs gerar --simbolo <svg> --fundo "#RRGGBB" --cor "#RRGGBB" --prancha <pasta> [--projeto <raiz>] [--ocupacao 0.88] [--remover-antigos]
//   node favicon.mjs validar [--projeto <raiz>] [--url https://site]
//
// Usa o sharp que já vem com o Next do projeto. Saída 0: passou. 1: reprovado. 2: pedido errado.

import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

// Os limites de tamanho, ocupação e contraste são escolhas da skill. O Google aceita a partir de 8 px.
const LADO_MINIMO = 48;
const DESENHO_MINIMO = 0.7; // diâmetro do desenho sobre o lado do ícone
const RAIO_SEGURO = 0.95; // ponto mais distante do centro, sobre o raio do círculo
const CONTRASTE_MINIMO = 3;
const FORMATOS_GOOGLE = ["ico", "png", "jpeg", "gif", "bmp", "ppm", "tiff"];
// src/app/favicon.ico que vem na base. Se o arquivo da base mudar, atualize aqui.
const HASH_PADRAO = "2b8ad2d33455a8f736fc3a8ebf8f0bdea8848ad4c0db48a2833bd0f9cd775932";
const ARQUIVOS = ["favicon.ico", "icon.png", "apple-icon.png"];

class Erro extends Error {}

function carregarSharp(projeto) {
  const doProjeto = createRequire(path.join(projeto, "package.json"));
  try {
    return doProjeto("sharp");
  } catch {}
  try {
    // Com pnpm, o sharp fica ao lado do Next e não na raiz do projeto.
    return createRequire(doProjeto.resolve("next/package.json"))("sharp");
  } catch {
    throw new Erro(`Não achei o sharp em ${projeto}. Ele vem com o Next: instale as dependências do projeto (npm ci).`);
  }
}

// --- Leitura -----------------------------------------------------------------

/** Separa as imagens de um .ico. Entradas antigas vêm em BMP, que o sharp não lê. */
function lerIco(buf) {
  const quantidade = buf.readUInt16LE(4);
  const fimDiretorio = 6 + quantidade * 16;
  if (!quantidade || fimDiretorio > buf.length) throw new Erro("diretório do .ico vazio ou incompleto");
  return Array.from({ length: quantidade }, (_, i) => {
    const item = 6 + i * 16;
    const inicio = buf.readUInt32LE(item + 12);
    const tamanho = buf.readUInt32LE(item + 8);
    if (inicio < fimDiretorio || tamanho < 26 || inicio + tamanho > buf.length) {
      throw new Erro(`entrada ${i + 1} do .ico fora dos limites do arquivo`);
    }
    const dados = buf.subarray(inicio, inicio + tamanho);
    const w = buf[item] || 256;
    const h = buf[item + 1] || 256;
    if (dados.readUInt32BE(0) === 0x89504e47) {
      return { w, h, png: dados, rgba8: dados[24] === 8 && dados[25] === 6 };
    }

    if (dados.readUInt32LE(0) < 40 || dados.readInt32LE(4) !== w || dados.readInt32LE(8) !== 2 * h) {
      throw new Erro("o BMP não corresponde ao diretório do .ico");
    }
    const bits = dados.readUInt16LE(14);
    if (bits !== 32 && bits !== 24) throw new Erro(`o .ico tem imagem BMP de ${bits} bits, que este script não lê`);
    const linha = Math.ceil((w * bits) / 32) * 4;
    const mascara = dados.readUInt32LE(0) + linha * h;
    const linhaMascara = Math.ceil(w / 32) * 4;
    if (mascara > tamanho || (bits === 24 && mascara + linhaMascara * h > tamanho)) throw new Erro("BMP incompleto no .ico");
    const data = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const de = dados.readUInt32LE(0) + (h - 1 - y) * linha + (x * bits) / 8;
        const oculto = (dados[mascara + (h - 1 - y) * linhaMascara + (x >> 3)] >> (7 - (x % 8))) & 1;
        const alfa = bits === 32 ? dados[de + 3] : oculto ? 0 : 255;
        data.set([dados[de + 2], dados[de + 1], dados[de], alfa], (y * w + x) * 4);
      }
    }
    return { w, h, data };
  });
}

/** Devolve o formato e todas as imagens do arquivo em RGBA. */
async function abrir(sharp, buf) {
  const rgba = async (entrada, opcoes) => {
    const { data, info } = await sharp(entrada, opcoes).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { w: info.width, h: info.height, data };
  };
  if (buf.length > 6 && buf.readUInt32LE(0) === 0x00010000) {
    const imagens = [];
    for (const item of lerIco(buf)) {
      const im = item.png ? { ...(await rgba(item.png)), rgba8: item.rgba8 } : item;
      if (im.w !== item.w || im.h !== item.h) throw new Erro("as dimensões da imagem divergem do diretório do .ico");
      imagens.push(im);
    }
    return { formato: "ico", imagens };
  }
  const meta = await sharp(buf).metadata();
  // O SVG não tem tamanho próprio: mede em 512 px no lado maior.
  const opcoes = meta.format === "svg" ? { density: (72 * 512) / Math.max(meta.width, meta.height) } : {};
  return { formato: meta.format, imagens: [await rgba(buf, opcoes)] };
}

// --- Medida ------------------------------------------------------------------

const luminancia = (cor) => {
  const [r, g, b] = cor.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
};
const distancia = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hex = (cor) => "#" + cor.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** A cor mais frequente evita misturar a tinta com os tons de suavização das bordas. */
function corMaisComum(cores) {
  const contagem = new Map();
  let dominante = cores[0];
  let maior = 0;
  for (const cor of cores) {
    const chave = (cor[0] << 16) | (cor[1] << 8) | cor[2];
    const n = (contagem.get(chave) ?? 0) + 1;
    contagem.set(chave, n);
    if (n > maior) {
      maior = n;
      dominante = cor;
    }
  }
  return dominante;
}

/** Menor círculo que contém os pontos, por aproximação (Badoiu e Clarkson). */
function menorCirculo(pontos) {
  let [cx, cy] = pontos[0];
  const maisLonge = () => pontos.reduce((a, p) => (Math.hypot(p[0] - cx, p[1] - cy) > Math.hypot(a[0] - cx, a[1] - cy) ? p : a));
  for (let i = 1; i <= 3000; i++) {
    const p = maisLonge();
    cx += (p[0] - cx) / (i + 1);
    cy += (p[1] - cy) / (i + 1);
  }
  const p = maisLonge();
  return { cx, cy, r: Math.hypot(p[0] - cx, p[1] - cy) };
}

/** Primeiro e último ponto de cada linha do desenho: bastam para achar o círculo. */
function contorno(w, h, dentro) {
  const pontos = [];
  for (let y = 0; y < h; y++) {
    let [a, b] = [-1, -1];
    for (let x = 0; x < w; x++) if (dentro(y * w + x)) [a, b] = [a < 0 ? x : a, x];
    if (a >= 0) for (const canto of [y, y + 1]) pontos.push([a, canto], [b + 1, canto]);
  }
  return pontos;
}

/** Lê fundo e símbolo da própria imagem. O fundo é a cor mais comum na borda. */
function medir({ w, h, data }) {
  const cor = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const opaco = (i) => data[i * 4 + 3] >= 250;
  const todos = Array.from({ length: w * h }, (_, i) => i);
  const furos = todos.filter((i) => data[i * 4 + 3] < 255).length;
  const visiveis = todos.filter(opaco);
  const naBorda = visiveis.filter((i) => i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1);
  if (!naBorda.length) return { furos };

  const fundo = corMaisComum(naBorda.map(cor));
  // Ignore pequenas variações do fundo e pixels soltos antes de medir cor e diâmetro.
  const tinta = new Uint8Array(w * h);
  for (const i of visiveis) if (distancia(cor(i), fundo) > 24) tinta[i] = 1;
  const desenho = visiveis.filter((i) => tinta[i] && (
    (i % w > 0 && tinta[i - 1]) || (i % w < w - 1 && tinta[i + 1]) || tinta[i - w] || tinta[i + w]
  ));
  if (!desenho.length) return { furos, fundo };
  const simbolo = corMaisComum(desenho.map(cor));
  const corte = distancia(simbolo, fundo) / 2;
  const mascara = new Uint8Array(w * h);
  for (const i of desenho) if (distancia(cor(i), fundo) > corte) mascara[i] = 1;
  const pontos = contorno(w, h, (i) => mascara[i]);
  return {
    furos,
    fundo,
    simbolo,
    contraste: contraste(fundo, simbolo),
    desenho: (menorCirculo(pontos).r * 2) / w,
    alcance: Math.max(...pontos.map(([x, y]) => Math.hypot(x - w / 2, y - h / 2))) / (w / 2),
  };
}

const pct = (v) => `${Math.round(v * 100)}%`;

/** Mede um arquivo e devolve o resumo e as reprovações. */
async function avaliar(sharp, buf, nome = "") {
  const falhas = [];
  const resumo = [];
  if (createHash("sha256").update(buf).digest("hex") === HASH_PADRAO) falhas.push("é o favicon padrão que vem na base");
  const { formato, imagens } = await abrir(sharp, buf);
  if (!FORMATOS_GOOGLE.includes(formato)) falhas.push(`formato ${formato} fora da lista do Google`);
  const esperado = path.extname(nome).slice(1).toLowerCase();
  if (["ico", "png"].includes(esperado) && esperado !== formato) falhas.push(`esperado ${esperado}, encontrado ${formato}`);
  const lados = imagens.map((im) => Math.min(im.w, im.h));
  if (Math.max(...lados) < LADO_MINIMO) falhas.push(`a maior imagem tem ${Math.max(...lados)} px; o mínimo é ${LADO_MINIMO}`);

  for (const im of imagens) {
    const onde = `${im.w}x${im.h}`;
    const m = medir(im);
    if (im.rgba8 === false) falhas.push(`${onde}: PNG dentro do .ico precisa ser RGBA de 8 bits, ou o Next recusa`);
    if (im.w !== im.h) falhas.push(`${onde}: não é quadrado`);
    if (m.furos) falhas.push(`${onde}: ${m.furos} pixels transparentes (${((100 * m.furos) / (im.w * im.h)).toFixed(1)}%)`);
    if (!m.fundo) falhas.push(`${onde}: sem fundo sólido até a borda`);
    else if (!m.simbolo) falhas.push(`${onde}: não achei símbolo; ícone vazio ou da mesma cor do fundo`);
    else if (im.w === im.h) {
      resumo.push(`${onde}: ${hex(m.simbolo)} em ${hex(m.fundo)}, contraste ${m.contraste.toFixed(1)}, desenho ${pct(m.desenho)}, alcance ${pct(m.alcance)}`);
      if (m.contraste < CONTRASTE_MINIMO) falhas.push(`${onde}: contraste ${m.contraste.toFixed(1)}; o mínimo é ${CONTRASTE_MINIMO}`);
      if (m.desenho < DESENHO_MINIMO) falhas.push(`${onde}: símbolo pequeno, ${pct(m.desenho)} do lado; o mínimo é ${pct(DESENHO_MINIMO)}`);
      if (m.alcance > RAIO_SEGURO) falhas.push(`${onde}: símbolo sai da área segura do círculo, ${pct(m.alcance)} do raio; o máximo é ${pct(RAIO_SEGURO)}`);
    }
  }
  return { falhas, resumo };
}

// --- Projeto -----------------------------------------------------------------

function pastaApp(projeto) {
  const pastas = ["app", "src/app"].map((p) => path.join(projeto, p)).filter(existsSync);
  if (!pastas.length) throw new Erro(`Não achei app nem src/app em ${projeto}. Confira --projeto.`);
  if (pastas.length > 1) throw new Erro("Existem app e src/app. O Next usa app. Resolva a duplicidade antes de continuar.");
  const app = realpathSync(pastas[0]);
  const rel = path.relative(realpathSync(projeto), app);
  if (!["app", path.join("src", "app")].includes(rel)) throw new Erro(`Pasta de ícones fora do local esperado: ${app}`);
  return app;
}

/** Só as imagens estáticas do App Router podem ser removidas. */
function sobras(projeto, app) {
  const nomes = readdirSync(app).filter((n) => !ARQUIVOS.includes(n));
  const imagens = nomes.filter((n) => /^(icon\d*\.(ico|jpe?g|png|svg)|apple-icon\d*\.(jpe?g|png))$/.test(n));
  const codigo = nomes.filter((n) => /^(apple-)?icon\d*\.[jt]sx?$/.test(n));
  const pasta = path.join(projeto, "public");
  const publicos = existsSync(pasta) ? readdirSync(pasta).filter((n) =>
    /^(favicon(-\d+x\d+)?\.(ico|png|svg|jpe?g|gif)|apple-touch-icon(-\d+x\d+)?(-precomposed)?\.png)$/i.test(n)
  ) : [];
  return {
    removiveis: imagens.map((n) => path.join(app, n)),
    manuais: [...codigo.map((n) => path.join(app, n)), ...publicos.map((n) => path.join(pasta, n))],
  };
}

function dentroDeRepositorio(pasta) {
  for (let p = path.resolve(pasta); ; p = path.dirname(p)) {
    if (existsSync(path.join(p, ".git"))) return true;
    if (p === path.dirname(p)) return false;
  }
}

function conferirArquivo(arquivo, app) {
  const info = lstatSync(arquivo, { throwIfNoEntry: false });
  if (info && (!info.isFile() || info.nlink !== 1 || path.dirname(realpathSync(arquivo)) !== app)) {
    throw new Erro(`Esperava um arquivo regular dentro da pasta de ícones: ${arquivo}`);
  }
}

function conferirCopia(arquivo, copia) {
  if (!copia || !lstatSync(copia, { throwIfNoEntry: false })?.isFile() ||
      realpathSync(copia) === realpathSync(arquivo) || !readFileSync(copia).equals(readFileSync(arquivo))) {
    throw new Erro(`Cópia ausente ou diferente. Arquivo preservado: ${arquivo}`);
  }
}

// Não sobrescreve uma cópia anterior.
function guardar(arquivo, pasta) {
  const { name, ext } = path.parse(arquivo);
  const conteudo = readFileSync(arquivo);
  for (let n = 1; ; n++) {
    const copia = path.join(pasta, n === 1 ? name + ext : `${name}.${n}${ext}`);
    if (existsSync(copia)) {
      if (lstatSync(copia).isFile() && readFileSync(copia).equals(conteudo)) return copia;
      continue;
    }
    mkdirSync(pasta, { recursive: true });
    writeFileSync(copia, conteudo, { flag: "wx" });
    return copia;
  }
}

// --- Gerar -------------------------------------------------------------------

function lerCor(texto, nome) {
  if (!/^#[0-9a-f]{6}$/i.test(texto ?? "")) throw new Erro(`--${nome} precisa estar no formato "#RRGGBB".`);
  return [1, 3, 5].map((i) => parseInt(texto.slice(i, i + 2), 16));
}

/** Pinta a forma do SVG com a cor do símbolo, centrada pelo menor círculo que a contém. */
async function desenhar(sharp, svg, fundo, cor, ocupacao) {
  const LADO = 1536;
  const { width, height, format } = await sharp(svg).metadata();
  if (format !== "svg") throw new Erro("--simbolo precisa ser um arquivo SVG.");
  const forma = async (escala) => {
    const { data, info } = await sharp(svg, { density: 72 * escala }).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    return { data, w: info.width, h: info.height };
  };

  const previa = await forma(1024 / Math.max(width, height));
  const pontos = contorno(previa.w, previa.h, (i) => previa.data[i] > 127);
  if (!pontos.length) throw new Erro("O SVG não tem forma visível.");
  let cheios = 0;
  for (const alfa of previa.data) if (alfa > 127) cheios++;
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])];
  const caixa = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
  if (cheios > caixa * 0.98) throw new Erro("O SVG é um retângulo cheio. Use o símbolo sem o fundo.");

  const circulo = menorCirculo(pontos);
  // Os cantos de um pixel podem avançar meia diagonal no raio da menor imagem.
  const diametro = Math.min(ocupacao, RAIO_SEGURO - Math.SQRT2 / LADO_MINIMO);
  const ajuste = (diametro * LADO) / 2 / circulo.r;
  const grande = await forma((1024 / Math.max(width, height)) * ajuste);
  const [dx, dy] = [LADO / 2 - (circulo.cx * grande.w) / previa.w, LADO / 2 - (circulo.cy * grande.h) / previa.h].map(Math.round);
  const data = Buffer.alloc(LADO * LADO * 3);
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const [gx, gy] = [x - dx, y - dy];
      const alfa = gx >= 0 && gy >= 0 && gx < grande.w && gy < grande.h ? grande.data[gy * grande.w + gx] / 255 : 0;
      for (let c = 0; c < 3; c++) data[(y * LADO + x) * 3 + c] = Math.round(fundo[c] + (cor[c] - fundo[c]) * alfa);
    }
  }
  return sharp(data, { raw: { width: LADO, height: LADO, channels: 3 } }).png().toBuffer();
}

const reduzir = (sharp, mestre, lado) => sharp(mestre).resize(lado, lado).ensureAlpha().png({ compressionLevel: 9 }).toBuffer();

function montarIco(pngs, lados) {
  const cabeca = Buffer.alloc(6 + 16 * pngs.length);
  cabeca.writeUInt16LE(1, 2);
  cabeca.writeUInt16LE(pngs.length, 4);
  let inicio = cabeca.length;
  pngs.forEach((png, i) => {
    const item = 6 + i * 16;
    cabeca.set([lados[i], lados[i], 0, 0, 1, 0, 32, 0], item);
    cabeca.writeUInt32LE(png.length, item + 8);
    cabeca.writeUInt32LE(inicio, item + 12);
    inicio += png.length;
  });
  return Buffer.concat([cabeca, ...pngs]);
}

/** Folha com o ícone em tamanho real, recortado em círculo, e uma ampliação para conferir o detalhe. */
async function prancha(sharp, colunas) {
  const [MARGEM, COLUNA] = [110, 210];
  const LARGURA = MARGEM + COLUNA * Math.max(colunas.length, 2);
  const TEMAS = [["#ffffff", "#202124"], ["#22242a", "#e8eaed"]];
  const pecas = [];
  const textos = [];
  const escrever = (x, y, t, cor) => textos.push(`<text x="${x}" y="${y}" fill="${cor}">${t}</text>`);

  // Pior caso: o buscador encolhe o ícone e o põe sobre um círculo branco.
  const recortar = async (icone, z, encolhido) => {
    const Z = z * 8;
    const lado = encolhido ? Math.round((Z * 2) / 3) : Z;
    const miolo = await sharp(icone).resize(lado, lado).png().toBuffer();
    const circulo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Z}" height="${Z}"><circle cx="${Z / 2}" cy="${Z / 2}" r="${Z / 2}"/></svg>`);
    const cheio = await sharp({ create: { width: Z, height: Z, channels: 4, background: "#ffffff" } })
      .composite([{ input: miolo, gravity: "centre" }, { input: circulo, blend: "dest-in" }]).png().toBuffer();
    return sharp(cheio).resize(z, z).png().toBuffer();
  };

  let y = 0;
  const faixas = [];
  for (const [fundo, tinta] of TEMAS) {
    const topo = y;
    colunas.forEach((c, i) => escrever(MARGEM + i * COLUNA, y + 26, c.nome, tinta));
    y += 48;
    for (const [z, encolhido] of [[16], [28], [48], [96], [28, true], [48, true]]) {
      escrever(12, y + z / 2 + 5, encolhido ? `${z} px pior` : `${z} px`, tinta);
      for (const [i, c] of colunas.entries()) pecas.push({ input: await recortar(c.icone, z, encolhido), left: MARGEM + i * COLUNA, top: y });
      y += z + 22;
    }
    for (const [z, vezes] of [[28, 6], [16, 8]]) {
      escrever(12, y + (z * vezes) / 2, `${z} px`, tinta);
      escrever(12, y + (z * vezes) / 2 + 18, `ampliado ${vezes}x`, tinta);
      for (const [i, c] of colunas.entries()) {
        const zoom = await sharp(await recortar(c.icone, z)).resize(z * vezes, z * vezes, { kernel: "nearest" }).png().toBuffer();
        pecas.push({ input: zoom, left: MARGEM + i * COLUNA, top: y });
      }
      y += z * vezes + 22;
    }
    faixas.push(`<rect y="${topo}" width="${LARGURA}" height="${y - topo}" fill="${fundo}"/>`);
  }
  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${y}" font-family="Arial, sans-serif" font-size="14">${faixas.join("")}${textos.join("")}</svg>`;
  return sharp(Buffer.from(base)).composite(pecas).removeAlpha().png().toBuffer();
}

async function gerar(op, projeto) {
  if (!op.simbolo || !existsSync(op.simbolo)) throw new Erro("--simbolo precisa ser o caminho de um SVG que existe.");
  const fundo = lerCor(op.fundo, "fundo");
  const cor = lerCor(op.cor, "cor");
  const ocupacao = Number(op.ocupacao);
  if (!(ocupacao >= DESENHO_MINIMO && ocupacao <= RAIO_SEGURO)) throw new Erro(`--ocupacao vai de ${DESENHO_MINIMO} a ${RAIO_SEGURO}.`);
  if (!op.prancha) throw new Erro("--prancha precisa ser uma pasta fora do repositório.");
  if (dentroDeRepositorio(op.prancha)) throw new Erro(`A pasta da prancha está dentro de um repositório: ${path.resolve(op.prancha)}`);
  const app = pastaApp(projeto);
  const { removiveis, manuais } = sobras(projeto, app);
  if (manuais.length || (removiveis.length && !op["remover-antigos"])) {
    for (const arquivo of manuais) console.log(`  revisar manualmente   ${arquivo}`);
    for (const arquivo of removiveis) console.log(`  imagem antiga         ${arquivo}`);
    console.log(manuais.length
      ? "Nada foi gravado. Revise o código e os arquivos públicos indicados antes de continuar."
      : "Nada foi gravado. Para guardar e remover essas imagens, use --remover-antigos.");
    return 1;
  }
  const destinos = ARQUIVOS.map((nome) => path.join(app, nome));
  for (const arquivo of [...destinos, ...removiveis]) conferirArquivo(arquivo, app);
  const sharp = carregarSharp(projeto);

  const mestre = await desenhar(sharp, readFileSync(op.simbolo), fundo, cor, ocupacao);
  const lados = [48, 96, 192];
  const pngs = await Promise.all(lados.map((l) => reduzir(sharp, mestre, l)));
  const novos = {
    "favicon.ico": montarIco(pngs, lados),
    "icon.png": pngs[2],
    "apple-icon.png": await reduzir(sharp, mestre, 180),
  };

  // Nada é gravado no projeto se o resultado não passaria na validação.
  const falhas = [];
  for (const [nome, buf] of Object.entries(novos)) falhas.push(...(await avaliar(sharp, buf, nome)).falhas.map((f) => `${nome}: ${f}`));
  if (falhas.length) {
    console.log(`REPROVADO, nada foi gravado:\n${falhas.map((f) => `  - ${f}`).join("\n")}`);
    return 1;
  }

  const antes = path.join(op.prancha, "antes");
  const trocados = destinos.filter((a) => existsSync(a) && !readFileSync(a).equals(novos[path.basename(a)]));
  const copias = new Map();
  for (const arquivo of [...trocados, ...removiveis]) copias.set(arquivo, guardar(arquivo, antes));

  const colunas = [{ nome: "Novo", icone: mestre }];
  const icoAntigo = copias.get(path.join(app, "favicon.ico"));
  if (icoAntigo) {
    try {
      const { imagens } = await abrir(sharp, readFileSync(icoAntigo));
      const im = imagens.reduce((a, b) => (b.w > a.w ? b : a));
      colunas.unshift({ nome: "Antes", icone: await sharp(im.data, { raw: { width: im.w, height: im.h, channels: 4 } }).png().toBuffer() });
    } catch {
      console.warn("O favicon anterior foi guardado, mas não foi possível mostrá-lo na prancha.");
    }
  }
  mkdirSync(op.prancha, { recursive: true });
  writeFileSync(path.join(op.prancha, "prancha.png"), await prancha(sharp, colunas));

  for (const [nome, buf] of Object.entries(novos)) {
    const destino = path.join(app, nome);
    if (existsSync(destino)) {
      if (readFileSync(destino).equals(buf)) continue;
      conferirArquivo(destino, app);
      conferirCopia(destino, copias.get(destino));
    }
    writeFileSync(destino, buf);
    console.log(`  gravado   ${path.join(app, nome)} (${buf.length} bytes)`);
  }
  for (const arquivo of removiveis) {
    conferirArquivo(arquivo, pastaApp(projeto));
    conferirCopia(arquivo, copias.get(arquivo));
    unlinkSync(arquivo);
    if (existsSync(arquivo)) throw new Erro(`Não consegui remover ${arquivo}`);
    console.log(`  removido  ${arquivo}`);
  }
  if (existsSync(antes)) console.log(`  cópias    ${antes}`);
  console.log(`  prancha   ${path.join(op.prancha, "prancha.png")}`);
  return 0;
}

// --- Validar -----------------------------------------------------------------

function mostrar(nome, { falhas, resumo }) {
  console.log(`${falhas.length ? "REPROVADO" : "ok       "} ${nome}`);
  for (const r of resumo) console.log(`    ${r}`);
  for (const f of falhas) console.log(`  - ${f}`);
  return falhas.length;
}

const avaliarSemQuebrar = (sharp, buf, nome) => avaliar(sharp, buf, nome).catch((e) => ({ falhas: [`não consegui ler: ${e.message}`], resumo: [] }));

async function validarPasta(sharp, projeto) {
  const app = pastaApp(projeto);
  let total = 0;
  for (const nome of ARQUIVOS) {
    const arquivo = path.join(app, nome);
    total += mostrar(nome, existsSync(arquivo) ? await avaliarSemQuebrar(sharp, readFileSync(arquivo), nome) : { falhas: ["arquivo ausente"], resumo: [] });
  }
  const { removiveis, manuais } = sobras(projeto, app);
  for (const arquivo of [...removiveis, ...manuais]) {
    total += mostrar(path.relative(projeto, arquivo), { falhas: ["outro ícone encontrado, revise antes de publicar"], resumo: [] });
  }
  return total;
}

async function validarUrl(sharp, url, projeto, comparar) {
  const app = comparar ? pastaApp(projeto) : null;
  const pagina = await fetch(url);
  if (!pagina.ok) throw new Erro(`${url} respondeu ${pagina.status}.`);
  const doProjeto = createRequire(path.join(projeto, "package.json"));
  const { parse } = doProjeto("next/dist/compiled/node-html-parser");
  const doc = parse(await pagina.text());
  const base = new URL(doc.querySelector("head > base[href]")?.getAttribute("href") ?? "", pagina.url);
  const tags = doc.querySelectorAll("head > link[href]").map((tag) => ({
    tag,
    rel: (tag.getAttribute("rel") ?? "").trim().toLowerCase().replace(/\s+/g, " "),
    href: (tag.getAttribute("href") ?? "").trim(),
  })).filter(({ rel, href }) => href && /^(shortcut icon|icon|apple-touch-icon(-precomposed)?)$/.test(rel));
  let total = 0;
  if (!tags.some(({ rel }) => rel.startsWith("apple-"))) total += mostrar(pagina.url, { falhas: ["a página não tem apple-touch-icon"], resumo: [] });
  if (!tags.some(({ rel }) => !rel.startsWith("apple-"))) total += mostrar(pagina.url, { falhas: ["a página não tem rel icon"], resumo: [] });
  for (const { tag, rel, href } of tags) {
    const alvo = new URL(href, base);
    const resposta = await fetch(alvo);
    const tipo = resposta.headers.get("content-type") ?? "sem tipo";
    const buf = Buffer.from(await resposta.arrayBuffer());
    const r = resposta.ok ? await avaliarSemQuebrar(sharp, buf, alvo.pathname) : { falhas: [], resumo: [] };
    if (!resposta.ok) r.falhas.push(`respondeu ${resposta.status}`);
    if (!tipo.startsWith("image/")) r.falhas.push(`tipo ${tipo}; deveria ser image/...`);
    if (app && resposta.ok) {
      const nome = rel.startsWith("apple-") ? "apple-icon.png" : alvo.pathname.endsWith(".ico") ? "favicon.ico" : "icon.png";
      const local = path.join(app, nome);
      if (!existsSync(local) || !readFileSync(local).equals(buf)) r.falhas.push(`conteúdo diferente de ${nome} ou arquivo local ausente`);
    }
    console.log(tag.toString());
    total += mostrar(`${resposta.status} ${tipo} ${alvo.href}`, r);
  }
  return total;
}

async function validar(op, projeto) {
  const sharp = carregarSharp(projeto);
  const total = op.url ? await validarUrl(sharp, op.url, projeto, Boolean(op.projeto)) : await validarPasta(sharp, projeto);
  console.log(total ? `\nREPROVADO: ${total} problema(s).` : "\nAPROVADO.");
  return total ? 1 : 0;
}

// --- Entrada -----------------------------------------------------------------

try {
  const texto = { type: "string" };
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      simbolo: texto, fundo: texto, cor: texto, prancha: texto, projeto: texto, url: texto, ocupacao: { ...texto, default: "0.88" },
      "remover-antigos": { type: "boolean" },
    },
  });
  const comando = { gerar, validar }[positionals[0]];
  if (positionals.length !== 1 || !["gerar", "validar"].includes(positionals[0])) throw new Erro("Diga apenas um comando: gerar ou validar.");
  process.exitCode = await comando(values, path.resolve(values.projeto ?? "."));
} catch (e) {
  console.error(e instanceof Erro || e.code?.startsWith("ERR_PARSE_ARGS") ? e.message : e);
  process.exitCode = 2;
}
