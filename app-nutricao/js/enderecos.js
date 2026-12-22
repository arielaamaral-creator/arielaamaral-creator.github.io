// Endereços do Nutri de Bolso, num lugar só. Nada aqui leva o nome de uma pessoa.
// Troca de endereço: mude os NOVOS, mantenha os ANTIGOS na lista para a mudança com um toque
// (js/mudanca.js) e para o app reconhecer quem chega do endereço antigo.

export const SITE = 'https://nutri-de-bolso.pages.dev/';
export const SERVIDOR = 'https://nutri.nutridebolso.workers.dev';
export const PACOTE_ANDROID = 'app.nutridebolso';
export const LOJA_ANDROID = `https://play.google.com/store/apps/details?id=${PACOTE_ANDROID}`;
export const EMAIL_CONTATO = 'nutridebolso.app@gmail.com';

// Aviso de mudança no endereço antigo. Ligue (ativa: true) só quando o endereço novo e o
// servidor novo já estiverem no ar. "data" = dia em que o endereço antigo vira só aviso.
export const MUDANCA = { ativa: true, data: '2027-01-31' };

// Endereços de antes. O site antigo vira só um aviso com o botão de levar os dados.
export const SITES_ANTIGOS = ['https://arielaamaral-creator.github.io/app-nutricao/'];
export const SERVIDORES_ANTIGOS = ['https://nutri.ariela-amaral.workers.dev'];

const semBarra = (u) => String(u || '').replace(/\/+$/, '');
/** Este app está rodando no endereço novo (ou no computador de quem desenvolve)? */
export function noEnderecoNovo(origem = globalThis.location?.origin || '') {
  return semBarra(SITE).startsWith(origem) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem);
}
/** Este app está rodando num endereço antigo? */
export const noEnderecoAntigo = (href = globalThis.location?.href || '') => SITES_ANTIGOS.some((s) => href.startsWith(s));
/** O servidor é do Nutri de Bolso (o atual ou um antigo)? Links para outro servidor pedem confirmação. */
export const servidorOficial = (url) => [SERVIDOR, ...SERVIDORES_ANTIGOS].includes(semBarra(url));
/** Só o nome do servidor (para mostrar na tela de confirmação). */
export const nomeDoServidor = (url) => { try { return new URL(url).host; } catch { return String(url || ''); } };
/** Troca um servidor antigo pelo novo (só nos endereços do próprio app). */
export const servidorAtual = (url) => (SERVIDORES_ANTIGOS.includes(semBarra(url)) ? SERVIDOR : url);
/**
 * Servidor escolhido por fora (?servidor=, localStorage) só vale se for o oficial (ou um antigo,
 * que vira o novo) ou se o próprio app estiver rodando no computador de quem desenvolve.
 * Assim um link armado não faz o painel ou o app mandarem senha/dados para outro lugar.
 */
export function servidorPermitido(url, host = globalThis.location?.hostname || '') {
  const u = semBarra(url);
  if (!u) return null;
  if (u === semBarra(SERVIDOR) || SERVIDORES_ANTIGOS.includes(u)) return semBarra(servidorAtual(u));
  if (/^(localhost|127\.0\.0\.1)$/.test(host) && /^https?:\/\/[^/\s]+$/.test(u)) return u;
  return null;
}
/** Endereço para links que vão para outra pessoa ou outro aparelho. No app da Play Store as telas
 * vêm de dentro do pacote (https://localhost), então o link usa o site. */
export function enderecoDoApp(loc = globalThis.location) {
  if (!loc || /^(localhost|127\.0\.0\.1)$/.test(loc.hostname) && globalThis.Capacitor?.isNativePlatform?.()) return SITE;
  return loc.origin + loc.pathname;
}
