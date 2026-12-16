# AGENTS.md

Instruções para agentes de IA que trabalham neste repositório.

## Visão geral do projeto

**cms-consulta** é um site de consultas rápidas de CNPJ para clientes da CMS Consultoria Empresarial.

## Diretrizes

- Idioma: textos da interface, documentação e mensagens voltadas ao usuário em português (pt-BR).
- Dados de clientes: não registre em logs nem envie a serviços externos dados pessoais além do estritamente necessário para a consulta.
- Segredos: nunca faça commit de chaves de API, `.env` ou credenciais.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript e Tailwind CSS 4. O código fica em `src/app`.
- Comandos: `npm run dev`, `npm run lint` e `npm run build`.
- Salve arquivos em UTF-8 **sem BOM**. Um BOM no `globals.css` quebra o build do Turbopack.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
