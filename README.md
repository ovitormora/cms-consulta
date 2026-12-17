# cms-consulta

Site de consultas rápidas de CNPJ para a equipe da CMS Consultoria Empresarial.
A pessoa digita o CNPJ e vê o registro da empresa na JUCEMA e a situação no
Simples Nacional e no MEI, pela BrasilAPI.

A JUCEMA não aceita conexões da Vercel, então, em produção, as consultas a ela
passam por uma ponte no Google Cloud Run (`ponte/`). Na sua máquina, o site
consulta a JUCEMA direto.

## Como rodar

Requer Node.js 20.9 ou mais recente.

```bash
npm install
npm run dev
```

Depois, abra http://localhost:3000.

Outros comandos:

- `npm run lint`: verifica o código.
- `npm run build`: gera a versão de produção.
- `npm test`: faz o build e roda os testes.
- `ponte/publicar.sh <projeto>`: publica a ponte da JUCEMA no Cloud Run.
