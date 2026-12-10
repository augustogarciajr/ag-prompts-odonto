'use strict';
const { conferirSenha, corpo } = require('./_util');

/* Busca fotos no Pexels (licença livre para uso comercial). */
module.exports = async function (req, res) {
  if (req.method !== 'POST') { res.status(405).json({ erro: 'Método não permitido.' }); return; }
  const b = corpo(req);
  const falha = await conferirSenha(b.senha);
  if (falha) { res.status(falha.status).json({ erro: falha.erro }); return; }

  const chave = process.env.PEXELS_API_KEY;
  if (!chave) { res.status(503).json({ erro: 'A chave do banco de fotos ainda não foi configurada na Vercel (PEXELS_API_KEY).' }); return; }

  const q = String(b.q || '').trim().slice(0, 120);
  if (!q) { res.status(400).json({ erro: 'Escreva o que procurar.' }); return; }

  try {
    const url = 'https://api.pexels.com/v1/search?per_page=12&orientation=portrait&locale=pt-BR&query=' + encodeURIComponent(q);
    const r = await fetch(url, { headers: { Authorization: chave } });
    const j = await r.json().catch(function () { return {}; });
    if (!r.ok) { res.status(502).json({ erro: 'O banco de fotos não respondeu.' }); return; }
    const fotos = (j.photos || []).map(function (p) {
      return { id: p.id, thumb: p.src && p.src.medium, full: p.src && (p.src.large2x || p.src.large), autor: p.photographer, link: p.url, alt: p.alt || '' };
    }).filter(function (p) { return p.thumb && p.full; });
    res.status(200).json({ fotos: fotos });
  } catch (e) {
    res.status(502).json({ erro: 'Não consegui falar com o banco de fotos agora.' });
  }
};
