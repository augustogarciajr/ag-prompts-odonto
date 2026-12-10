# AG Prompts Odonto

Uso pessoal. Duas páginas estáticas (HTML + JavaScript, sem build), publicadas na Vercel direto da branch `main`.

## index.html: prompts

Monta prompts para o Instagram de dentistas, clínicas e especialidades odontológicas.

- 26 áreas, 270 temas, 5 formatos (foto, arte, Reels, legenda, Stories)
- Tipos de post: educativo, procedimento, caso clínico, bastidor e convite
- Arte e Stories têm dois modos: **Imagens prontas** (padrão; o prompt manda o ChatGPT ou o Gemini desenhar cada slide já com o texto, na identidade preto e dourado) e **Só o texto** (para o criador de slides e o botão Gerar com a IA)
- Perfil do Instituto S.A. já preenchido; tudo é opcional e editável
- Dados e logomarca ficam só no aparelho; as fotos só na sessão

## slides.html: criador de slides

Cola a resposta da IA (formato `SLIDE 1 / Título / Texto / Destaque / Imagem`, ou `TELA 1` para Stories) e gera PNGs 1080×1350 (feed) ou 1080×1920 (Stories) na identidade do Instituto S.A.: preto e dourado, Cormorant Garamond e Jost, logomarca e fotos da clínica.

- Modelos: capa, conteúdo, destaque e fechamento (com WhatsApp, Instagram, endereço, nome e CRO)
- Fundo preto ou claro
- Baixa cada PNG, um .zip com todos, ou envia pelo compartilhamento do celular
- Os dados da clínica vêm do app de prompts (mesmo navegador)

## Pastas

- `assets/fontes`: Cormorant Garamond e Jost (woff2, subconjunto latino)
- `assets/fotos`: fotos da clínica, extraídas do site institucional
- `assets/logo`: monograma e logomarca completa em três cores

## api: servidor (funções da Vercel), tudo em planos grátis

Só funcionam com as variáveis de ambiente configuradas no projeto da Vercel. Nenhum serviço cobra enquanto não houver faturamento ativado na conta: ao passar do limite do dia, a função só avisa e para.

- `APP_SENHA`: senha do app (obrigatória; protege todas as funções)
- `GEMINI_API_KEY`: chave grátis do Google AI Studio (`api/gerar.js` escreve slides, legendas e roteiros; tenta vários modelos grátis em sequência)
- `CF_ACCOUNT_ID` e `CF_API_TOKEN`: conta e token da Cloudflare com permissão Workers AI (`api/criar-imagem.js` cria imagens com FLUX.1 schnell; também é a reserva do texto, com Llama 3.3)
- `PEXELS_API_KEY`: chave grátis do Pexels (`api/foto.js` busca fotos; `api/imagem.js` baixa a escolhida)
- Opcionais: `MODELO_GEMINI` (lista de modelos separada por vírgula) e `MODELO_CF_TEXTO`

Sem as variáveis, o app continua funcionando como antes: monta o prompt e os slides, e as funções respondem que falta configurar.

Dados enviados ao plano grátis do Gemini podem ser usados pelo Google para melhorar os produtos dele. Não coloque nome nem dados que identifiquem pacientes.
