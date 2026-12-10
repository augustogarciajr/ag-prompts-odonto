'use strict';
const crypto = require('crypto');

function hash(s) { return crypto.createHash('sha256').update(String(s || '')).digest(); }

function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* Confere a senha do app (variável APP_SENHA na Vercel). Devolve null se estiver certa,
   ou um objeto {status, erro} para responder ao navegador. */
async function conferirSenha(senha) {
  const certa = process.env.APP_SENHA;
  if (!certa) { return { status: 503, erro: 'A senha do app ainda não foi configurada na Vercel (APP_SENHA).' }; }
  if (!crypto.timingSafeEqual(hash(senha), hash(certa))) {
    await esperar(700);
    return { status: 401, erro: 'Senha incorreta.' };
  }
  return null;
}

function corpo(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}

module.exports = { conferirSenha, corpo };
