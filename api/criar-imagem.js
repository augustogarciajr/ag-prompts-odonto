'use strict';
const { conferirSenha, corpo } = require('./_util');
const { temCF, cfTexto, cfImagem } = require('./_ia');

/* Cria uma imagem com o FLUX.1 schnell da Cloudflare (cota grátis diária).
   A descrição em português vira um prompt curto em inglês, e o estilo da clínica entra no fim. */
const ESTILOS = {
  foto: 'Editorial photograph, soft natural light, warm neutral tones with deep blacks and subtle golden highlights, minimal elegant composition, shallow depth of field, realistic, high detail. No text, no letters, no logos, no watermark.',
  textura: 'Abstract minimal background, deep black with subtle warm golden light, soft gradients, elegant and premium, large empty areas. No text, no letters, no logos, no objects.',
  traco: 'Minimal fine line art illustration, thin elegant golden lines on a solid deep black background, continuous line style, generous negative space, no shading. No text, no letters, no logos.'
};

const SISTEMA = 'You turn a short Portuguese description into an English prompt for an image generator. ' +
  'Describe only what is visible: subject, setting, objects and framing. At most 50 words. ' +
  'Never ask for written text, letters, signs or logos in the image. Reply with the prompt only, without quotes.';

module.exports = async function (req, res) {
  if (req.method !== 'POST') { res.status(405).json({ erro: 'Método não permitido.' }); return; }
  const b = corpo(req);
  const falha = await conferirSenha(b.senha);
  if (falha) { res.status(falha.status).json({ erro: falha.erro }); return; }

  if (!temCF()) { res.status(503).json({ erro: 'Para criar imagens, coloque CF_ACCOUNT_ID e CF_API_TOKEN na Vercel.' }); return; }

  const desc = String(b.desc || '').trim().slice(0, 400);
  if (!desc) { res.status(400).json({ erro: 'Descreva a imagem.' }); return; }
  const estilo = ESTILOS[b.estilo] ? b.estilo : 'foto';

  let cena = desc;
  try {
    const t = await cfTexto([{ role: 'system', content: SISTEMA }, { role: 'user', content: desc }], 160);
    const limpo = t.replace(/^\s*(prompt\s*:)?\s*["'“”]+|["'“”]+\s*$/gi, '').trim();
    if (limpo.length > 8) { cena = limpo.slice(0, 600); }
  } catch (e) {
    if (e.codigo === 'limite' || e.codigo === 'chave') { res.status(e.status).json({ erro: e.message }); return; }
    /* outros erros: segue com a descrição original */
  }

  try {
    const img = await cfImagem(cena.replace(/[\s.]+$/, '') + '. ' + ESTILOS[estilo]);
    res.status(200).json({ img: img, prompt: cena });
  } catch (e) {
    res.status(e.status || 502).json({ erro: e.message || 'Não consegui criar a imagem agora.' });
  }
};
