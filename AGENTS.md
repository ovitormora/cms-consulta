# AGENTS.md

Instruções para agentes de IA que trabalham neste repositório.

## Visão geral do projeto

**cms-consulta** é um site de consultas rápidas de CNPJ para a equipe da CMS Consultoria Empresarial. A equipe digita o CNPJ durante uma reunião com um possível cliente e vê, só para consulta:

- dados da Junta Comercial do Maranhão (JUCEMA): cadastro, último arquivamento, atividades, filiais e atos;
- se a empresa é optante pelo Simples Nacional e pelo MEI.

## Diretrizes

- Idioma: textos da interface, documentação e mensagens voltadas ao usuário em português (pt-BR).
- Dados de clientes: não registre em logs nem envie a serviços externos dados pessoais além do estritamente necessário para a consulta. Não guarde consultas, resultados nem histórico. Os logs registram só falhas técnicas, sem CNPJ, nome de empresa ou sócios.
- Segredos: nunca faça commit de chaves de API, `.env` ou credenciais.
- Fontes: toda informação mostrada indica de onde veio. Um dado ausente aparece como "não disponível", com o motivo, nunca como campo vazio.
- Sites oficiais: não automatize nem contorne captchas ou outras proteções. Faça só as requisições necessárias.
- CNPJ: aceite o formato numérico e o alfanumérico.
- Instalações: peça autorização antes de instalar ferramentas fora do projeto.
- Testes locais: suba servidores e navegadores numa porta livre escolhida pelo sistema, não numa porta fixa, e encerre ao final só os processos que você iniciou.
- Este arquivo: mantenha aqui só o que é duradouro e útil em todas as sessões e para todos os agentes. Não inclua o estado atual do projeto, tarefas em andamento nem detalhes de uma tarefa específica, e remova o que deixar de cumprir essa regra.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript e Tailwind CSS 4. A tela e as rotas ficam em `src/app`; a leitura das fontes (JUCEMA, BrasilAPI), em `src/lib`.
- `script/` tem scripts em Python de referência para comparar a leitura das fontes (`uv run script/consultar_jucema.py <CNPJ>`). Não fazem parte do site.
- Escopo e decisões do projeto: `docs/superpowers/specs/2026-12-16-consulta-cnpj-design.md`.
- Comandos: `npm run dev`, `npm run lint`, `npm run format` (Prettier), `npm run build` e `npm test` (faz o build, sobe o servidor, roda os testes do Vitest em `tests/` e desliga o servidor).
- A ponte da JUCEMA (`ponte/`) roda no Google Cloud Run, porque a JUCEMA não aceita conexões da Vercel. Ela executa `src/lib` direto no Node, sem build: ali, use só TypeScript que o Node sabe apagar (sem `enum` nem parâmetros com `private` no construtor) e importe com a extensão `.ts`.
- Salve arquivos em UTF-8 **sem BOM**. Um BOM no `globals.css` quebra o build do Turbopack.

## Git e pull requests

- Mensagens de commit e descrições de PR em português. O pre-commit roda o ESLint (sem tolerar avisos) e o Prettier nos arquivos do commit.
- Abra o PR contra a `main`. Antes de abrir um PR que dependa de outro, confira com `gh pr view <número>` se o outro ainda está aberto; se já foi aprovado, crie a branch a partir da `main` atualizada.
- Depois do push, acompanhe as verificações com `gh pr checks <número> --watch`: ESLint e Prettier, build e testes, e a prévia da Vercel. Só dê o trabalho por concluído com todas passando.
- Depois que o PR for aprovado, confira com `git log origin/main` se as mudanças chegaram à `main`.
- Quem aprova o PR é o usuário, nunca o agente.
- A Vercel publica a produção sozinha a cada mudança na `main` e gera uma prévia para cada PR. As prévias exigem login na Vercel. Variáveis de ambiente novas só valem a partir da próxima publicação.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
