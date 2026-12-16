# Continuação da ideação — cms-consulta

Resumo da conversa de 16/12/2026, para retomar em outra máquina.
Estamos na etapa de ideação (skill `brainstorming`). Nada foi programado ainda.

## O que queremos

Uma tela em que a equipe da CMS digita um CNPJ durante uma reunião ou
entrevista com um possível cliente e vê, para fins de informação:

- dados da JUCEMA: cadastro, sócios, atividades, abertura e atos;
- se a empresa é optante pelo Simples Nacional.

## Já decidido pelo usuário

- **Simples Nacional:** mostrar na hora o resultado da BrasilAPI, com a fonte
  indicada, e um botão "Confirmar na Receita" que copia o CNPJ e abre a
  consulta oficial para a pessoa colar e consultar.

- **Como construir:** opção A, com Next.js 16.2.12 (TypeScript), tela e API
  juntas, lendo a JUCEMA diretamente. Descartadas: B (Python/FastAPI) e
  C (conector JUCEMA do claude.ai).
- **Hospedagem:** Vercel, na região de São Paulo.
- **Empresa de fora do Maranhão:** mostrar os dados da BrasilAPI, com a fonte.
- **JUCEMA fora do ar:** mostrar o que a BrasilAPI tiver e avisar o que faltou.
- **CNPJ com letras:** aceitar.
- **Histórico:** não guardar as consultas.
- **Acesso:** só funcionários da CMS. Por enquanto, sem login, mas com limite
  de consultas.

## Propostas do Claude, ainda não confirmadas

- Limite: 10 consultas por minuto por pessoa (IP) e 300 por dia no total,
  contadas no Upstash Redis, que guarda só o IP e o número por alguns minutos.
- Atualizar o Next.js para a 16.5.2. A 16.2.12 tem falhas críticas
  publicadas, corrigidas na 16.4.5.

## O que foi verificado

- **Consulta de optantes** (https://consopt.www8.receita.fazenda.gov.br/consultaoptantes):
  usa hCaptcha invisível. Um envio sem o captcha retornou "Impedido por proteção
  Captcha. Erro na validação do Token." Não contornar essa proteção.
- **BrasilAPI** (`https://brasilapi.com.br/api/cnpj/v1/{cnpj}`): respondeu com
  opção pelo Simples e pelo MEI, datas e sócios (`qsa`). Pode estar defasada em
  relação à consulta oficial.
- **Portal da JUCEMA:** não respondeu a partir do Codespace, que sai pelos EUA,
  mas respondeu de uma máquina no Brasil. Provável bloqueio a acessos de fora
  do Brasil.
- **Página de consulta da JUCEMA**
  (https://portal.jucema.ma.gov.br/consulta-empresarial/f/pages/consulta-empresarial/consulta-empresarial-simples.xhtml):
  não tem captcha. É um sistema JSF/PrimeFaces: abre uma sessão (cookie
  `JSESSIONID` + `javax.faces.ViewState`), pesquisa pelo campo
  `frmConsulta:nome` e mostra o detalhe numa janela com abas
  (`frmVisualizar`). Nenhuma pesquisa real foi feita ainda.
- **www.jucema.ma.gov.br:** o certificado não corresponde ao endereço.
- **Conector JUCEMA:** em um teste, trouxe os dados cadastrais, mas atividades e
  atos vieram vazios, sem aviso, e não há campo de sócios. Criador desconhecido.
- **`reverse-api-engineer`:** não estava instalado no Codespace. Pedir
  autorização antes de instalar.

## Próximos passos

1. ~~O usuário escolhe A, B ou C.~~ Feito: A.
2. ~~Confirmar que o portal da JUCEMA abre na máquina dele.~~ Feito.
   Já existe uma página inicial "em construção" em Next.js.
3. Confirmar o limite de consultas e a versão do Next.js.
4. Escrever o documento do projeto e obter a aprovação antes de programar.
5. Capturar a consulta da JUCEMA com o `reverse-api-engineer`.
