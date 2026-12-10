'use strict';
const { conferirSenha, corpo } = require('./_util');
const { gemini, temCF, cfTexto } = require('./_ia');

/* Recebe o prompt montado pelo app e devolve o texto escrito pela IA.
   Primeiro o Gemini grátis; se ele falhar ou a cota do dia acabar, o Llama grátis da Cloudflare. */
module.exports = async function (req, res) {
  if (req.method !== 'POST') { res.status(405).json({ erro: 'Método não permitido.' }); return; }
  const b = corpo(req);
  const falha = await conferirSenha(b.senha);
  if (falha) { res.status(falha.status).json({ erro: falha.erro }); return; }

  const prompt = String(b.prompt || '').trim();
  if (prompt.length < 40 || prompt.length > 14000) { res.status(400).json({ erro: 'Prompt inválido.' }); return; }

  const temGemini = !!process.env.GEMINI_API_KEY;
  if (!temGemini && !temCF()) {
    res.status(503).json({ erro: 'Nenhuma IA configurada. Coloque GEMINI_API_KEY (ou CF_ACCOUNT_ID e CF_API_TOKEN) na Vercel.' });
    return;
  }

  let erroGemini = null;
  if (temGemini) {
    try {
      const g = await gemini(prompt);
      res.status(200).json({ texto: g.texto, via: 'Gemini' });
      return;
    } catch (e) { erroGemini = e; }
  }

  if (temCF()) {
    try {
      const t = await cfTexto([{ role: 'user', content: prompt }], 3000);
      res.status(200).json({ texto: t, via: 'Cloudflare' });
      return;
    } catch (e) {
      res.status(e.status || 502).json({ erro: (erroGemini ? erroGemini.message + ' ' : '') + e.message });
      return;
    }
  }

  res.status(erroGemini.status || 502).json({ erro: erroGemini.message });
};
