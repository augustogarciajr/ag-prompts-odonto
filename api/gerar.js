'use strict';
const { conferirSenha, corpo } = require('./_util');

/* Recebe o prompt montado pelo app e devolve o texto escrito pela IA (Claude). */
module.exports = async function (req, res) {
  if (req.method !== 'POST') { res.status(405).json({ erro: 'Método não permitido.' }); return; }
  const b = corpo(req);
  const falha = await conferirSenha(b.senha);
  if (falha) { res.status(falha.status).json({ erro: falha.erro }); return; }

  const chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) { res.status(503).json({ erro: 'A chave da IA ainda não foi configurada na Vercel (ANTHROPIC_API_KEY).' }); return; }

  const prompt = String(b.prompt || '').trim();
  if (prompt.length < 40 || prompt.length > 14000) { res.status(400).json({ erro: 'Prompt inválido.' }); return; }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.MODELO_IA || 'claude-sonnet-5-5',
        max_tokens: 3500,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const j = await r.json().catch(function () { return {}; });
    if (!r.ok) {
      res.status(502).json({ erro: (j.error && j.error.message) ? 'A IA recusou: ' + j.error.message : 'A IA não respondeu.' });
      return;
    }
    const texto = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('\n').trim();
    if (!texto) { res.status(502).json({ erro: 'A IA devolveu uma resposta vazia.' }); return; }
    res.status(200).json({ texto: texto });
  } catch (e) {
    res.status(502).json({ erro: 'Não consegui falar com a IA agora.' });
  }
};
