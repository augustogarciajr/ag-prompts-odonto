'use strict';
const { conferirSenha, corpo } = require('./_util');

/* Baixa uma foto do Pexels e devolve os bytes, para o navegador poder desenhá-la no slide. */
module.exports = async function (req, res) {
  if (req.method !== 'POST') { res.status(405).json({ erro: 'Método não permitido.' }); return; }
  const b = corpo(req);
  const falha = await conferirSenha(b.senha);
  if (falha) { res.status(falha.status).json({ erro: falha.erro }); return; }

  let u;
  try { u = new URL(String(b.u || '')); } catch (e) { res.status(400).json({ erro: 'Endereço inválido.' }); return; }
  if (u.protocol !== 'https:' || u.hostname !== 'images.pexels.com') { res.status(400).json({ erro: 'Só aceito fotos do Pexels.' }); return; }

  try {
    const r = await fetch(u.toString());
    if (!r.ok) { res.status(502).json({ erro: 'Não consegui baixar a foto.' }); return; }
    const tipo = r.headers.get('content-type') || '';
    if (tipo.indexOf('image/') !== 0) { res.status(502).json({ erro: 'Resposta inesperada.' }); return; }
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 4000000) { res.status(502).json({ erro: 'Foto grande demais.' }); return; }
    res.setHeader('content-type', tipo);
    res.setHeader('cache-control', 'private, max-age=3600');
    res.status(200).send(buf);
  } catch (e) {
    res.status(502).json({ erro: 'Não consegui baixar a foto agora.' });
  }
};
