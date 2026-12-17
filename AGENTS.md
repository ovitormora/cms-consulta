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
- Este arquivo: mantenha aqui só o que é duradouro e útil em todas as sessões e para todos os agentes. Não inclua o estado atual do projeto, tarefas em andamento nem detalhes de uma tarefa específica, e remova o que deixar de cumprir essa regra.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript e Tailwind CSS 4. O código fica em `src/app`.
- Comandos: `npm run dev`, `npm run lint`, `npm run format` (Prettier), `npm run build` e `npm test` (faz o build, sobe o servidor, roda os testes do Vitest em `tests/` e desliga o servidor).
- A ponte da JUCEMA (`ponte/`) roda no Google Cloud Run, porque a JUCEMA não aceita conexões da Vercel. Ela executa `src/lib` direto no Node, sem build: ali, use só TypeScript que o Node sabe apagar (sem `enum` nem parâmetros com `private` no construtor) e importe com a extensão `.ts`.
- Salve arquivos em UTF-8 **sem BOM**. Um BOM no `globals.css` quebra o build do Turbopack.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
