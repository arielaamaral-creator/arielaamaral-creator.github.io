// Mudança de endereço com um toque (lado do app). Sem dependência do resto do app, para a
// página de aviso do endereço antigo usar o mesmo arquivo.
//
// Sair: junta tudo o que o app guarda neste endereço (chaves "nutri:*"), compacta, tranca aqui
// com uma chave nova (AES-GCM) e deixa o pacote no servidor. O link é SITE#mudanca=<id>.<chave>:
// a chave fica depois do "#", então o servidor nunca a recebe.
// Chegar: o app no endereço novo baixa, destranca, grava e troca o servidor antigo pelo novo.

import { SITE, SERVIDOR, SERVIDORES_ANTIGOS, servidorAtual } from './enderecos.js';

const PREFIXO = 'nutri:';
const b64url = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64url = (t) => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function gzip(texto) {
  if (typeof CompressionStream === 'undefined') return { z: false, bytes: new TextEncoder().encode(texto) };
  const s = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'));
  return { z: true, bytes: new Uint8Array(await new Response(s).arrayBuffer()) };
}
async function gunzip(bytes, z) {
  if (!z) return new TextDecoder().decode(bytes);
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).text();
}

/** Tudo o que o app guarda neste endereço. */
export function juntarDados(store = localStorage) {
  const out = {};
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(PREFIXO)) out[k] = store.getItem(k); }
  return out;
}

/** Tranca os dados e devolve o texto do pacote + a chave (base64url). */
export async function trancar(dados) {
  const { z, bytes } = await gzip(JSON.stringify(dados));
  const chave = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['encrypt']);
  const cifra = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes));
  return { pacote: `${z ? 'z' : 'p'}.${b64url(iv)}.${b64url(cifra)}`, chave: b64url(chave) };
}
export async function destrancar(pacote, chave) {
  const [modo, iv, cifra] = String(pacote).split('.');
  const k = await crypto.subtle.importKey('raw', deB64url(chave), 'AES-GCM', false, ['decrypt']);
  const bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64url(iv) }, k, deB64url(cifra)));
  return JSON.parse(await gunzip(bytes, modo === 'z'));
}

/** Prepara a mudança e devolve o link para abrir no endereço novo. */
export async function prepararMudanca({ store = localStorage, servidor = SERVIDOR, site = SITE } = {}) {
  const dados = juntarDados(store);
  if (!Object.keys(dados).length) return site;
  const { pacote, chave } = await trancar(dados);
  const res = await fetch(`${servidor}/api/mudanca`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dados: pacote }) });
  const r = await res.json().catch(() => ({}));
  if (!res.ok || !r.id) throw new Error(r.erro || 'Não deu para preparar a mudança. Confira a internet e tente de novo.');
  return `${site}#mudanca=${r.id}.${chave}`;
}

/** Lê "#mudanca=<id>.<chave>" de um link ou do endereço. */
export function lerLinkMudanca(texto) {
  const m = String(texto || '').match(/#mudanca=([A-Za-z0-9_-]{10,40})\.([A-Za-z0-9_-]{40,})/);
  return m ? { id: m[1], chave: m[2] } : null;
}

/** Ajusta o que aponta para o servidor antigo (sincronização, login, casa). */
export function ajustarServidores(dados) {
  const out = { ...dados };
  for (const k of ['nutri:sync', 'nutri:conta', 'nutri:casa']) {
    if (!out[k]) continue;
    try { const o = JSON.parse(out[k]); if (o && o.url) { o.url = servidorAtual(o.url); for (const a of SERVIDORES_ANTIGOS) if (typeof o.mcp === 'string' && o.mcp.startsWith(a)) o.mcp = SERVIDOR + o.mcp.slice(a.length); out[k] = JSON.stringify(o); } } catch { /* fica como está */ }
  }
  return out;
}

/** Recebe a mudança: baixa, destranca e grava. O que já havia aqui fica guardado em "nutri:antes-da-mudanca". */
export async function receberMudanca({ id, chave }, { store = localStorage, servidor = SERVIDOR } = {}) {
  const res = await fetch(`${servidor}/api/mudanca/${id}`);
  const r = await res.json().catch(() => ({}));
  if (!res.ok || !r.dados) throw new Error(r.erro || 'Não deu para buscar seus dados. Tente de novo.');
  const dados = ajustarServidores(await destrancar(r.dados, chave));
  const antes = juntarDados(store);
  if (antes['nutri:v1']) store.setItem('nutri:antes-da-mudanca', JSON.stringify(antes));
  for (const [k, v] of Object.entries(dados)) store.setItem(k, v);
  return Object.keys(dados).length;
}
