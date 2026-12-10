'use strict';

/* Serviços de IA gratuitos usados pelo app.
   Texto: Gemini (plano grátis do Google AI Studio, sem cartão) e, como reserva, Llama na Cloudflare.
   Imagem: FLUX.1 schnell na Cloudflare (cota grátis diária de 10.000 neurons).
   Nenhum dos dois cobra nada enquanto não houver faturamento ativado na conta. */

class ErroIA extends Error {
  constructor(msg, status, codigo) {
    super(msg);
    this.status = status || 502;
    this.codigo = codigo || '';
  }
}

/* ---------- Gemini ---------- */
const GEMINI_PADRAO = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash'
];

function modelosGemini() {
  const lista = process.env.MODELO_GEMINI ? process.env.MODELO_GEMINI.split(',') : GEMINI_PADRAO;
  return lista.map(function (m) { return m.trim(); }).filter(Boolean);
}

/* Tenta os modelos grátis em sequência: cada modelo tem a sua própria cota diária,
   então, quando um esgota (429) ou não existe mais (404), passa para o próximo. */
async function gemini(prompt) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) { throw new ErroIA('Falta a chave do Gemini (GEMINI_API_KEY).', 503, 'sem-chave'); }
  let ultimo = null;
  for (const modelo of modelosGemini()) {
    let r, j;
    try {
      r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 8192, temperature: 0.9 }
        })
      });
      j = await r.json().catch(function () { return {}; });
    } catch (e) {
      ultimo = new ErroIA('Sem conexão com o Gemini.', 502);
      continue;
    }
    if (r.ok) {
      const c = (j.candidates || [])[0];
      const partes = (c && c.content && c.content.parts) || [];
      const texto = partes.filter(function (p) { return typeof p.text === 'string' && !p.thought; })
        .map(function (p) { return p.text; }).join('').trim();
      if (texto) { return { texto: texto, modelo: modelo }; }
      ultimo = new ErroIA('O Gemini devolveu uma resposta vazia.', 502);
      continue;
    }
    const msg = (j.error && j.error.message) || '';
    if (/API key not valid|API_KEY_INVALID|API key expired|API key was reported as leaked/i.test(msg)) {
      throw new ErroIA('O Gemini recusou a chave. Confira GEMINI_API_KEY na Vercel.', 502, 'chave');
    }
    if (r.status === 429) {
      ultimo = new ErroIA('O limite grátis de hoje do Gemini acabou.', 429, 'limite');
    } else {
      ultimo = new ErroIA('O Gemini não respondeu (' + r.status + ').', 502);
    }
  }
  throw ultimo || new ErroIA('O Gemini não respondeu.', 502);
}

/* ---------- Cloudflare Workers AI ---------- */
const CF_TEXTO = process.env.MODELO_CF_TEXTO || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const CF_IMAGEM = '@cf/black-forest-labs/flux-1-schnell';
const LIMITE_CF = 'O limite grátis de hoje da Cloudflare acabou. Ele renova às 21h (horário de Brasília).';

function temCF() { return !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN); }

async function cfRun(modelo, entrada) {
  if (!temCF()) { throw new ErroIA('Faltam CF_ACCOUNT_ID e CF_API_TOKEN na Vercel.', 503, 'sem-chave'); }
  const url = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(process.env.CF_ACCOUNT_ID) + '/ai/run/' + modelo;
  let r, j;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.CF_API_TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify(entrada)
    });
    j = await r.json().catch(function () { return {}; });
  } catch (e) {
    throw new ErroIA('Sem conexão com a Cloudflare.', 502);
  }
  if (!r.ok || j.success === false) {
    const erros = (j.errors || []).map(function (e) { return (e.code || '') + ' ' + (e.message || ''); }).join('; ');
    if (r.status === 429 || /4006|neuron|allocation|daily/i.test(erros)) { throw new ErroIA(LIMITE_CF, 429, 'limite'); }
    if (r.status === 401 || r.status === 403 || /10000|authenticat|unauthori/i.test(erros)) {
      throw new ErroIA('A Cloudflare recusou o acesso. Confira CF_ACCOUNT_ID e CF_API_TOKEN na Vercel.', 502, 'chave');
    }
    throw new ErroIA('A Cloudflare não respondeu (' + r.status + ').', 502);
  }
  return j.result || {};
}

async function cfTexto(mensagens, maxTokens) {
  const res = await cfRun(CF_TEXTO, { messages: mensagens, max_tokens: maxTokens || 3000 });
  let texto = res.response;
  if (typeof texto !== 'string' && res.choices && res.choices[0] && res.choices[0].message) { texto = res.choices[0].message.content; }
  texto = String(texto || '').trim();
  if (!texto) { throw new ErroIA('A IA da Cloudflare devolveu uma resposta vazia.', 502); }
  return texto;
}

async function cfImagem(prompt) {
  const res = await cfRun(CF_IMAGEM, { prompt: String(prompt).slice(0, 2000), steps: 4, seed: Math.floor(Math.random() * 2147483647) });
  if (!res.image) { throw new ErroIA('A Cloudflare não devolveu a imagem.', 502); }
  return res.image;
}

module.exports = { ErroIA, gemini, temCF, cfTexto, cfImagem };
