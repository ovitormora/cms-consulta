# AGENTS.md

Instruções para agentes de IA que trabalham neste repositório.

## Visão geral do projeto

**cms-consulta** é um site de consultas rápidas de CNPJ para clientes da CMS Consultoria Empresarial.

## Diretrizes

- Idioma: textos da interface, documentação e mensagens voltadas ao usuário em português (pt-BR).
- Dados de clientes: não registre em logs nem envie a serviços externos dados pessoais além do estritamente necessário para a consulta.
- Segredos: nunca faça commit de chaves de API, `.env` ou credenciais.
