# Consulta de CNPJ: documento do projeto

Data: 16/12/2026. Situação: aguardando aprovação.

## Para que serve

Durante uma reunião ou entrevista com um possível cliente, alguém da equipe da
CMS Consultoria Empresarial digita o CNPJ da empresa e, em poucos segundos, vê
na tela:

- os dados da Junta Comercial do Maranhão (JUCEMA): cadastro, último
  arquivamento, atividades, filiais e histórico de atos;
- se a empresa é optante pelo Simples Nacional (e pelo MEI).

As informações servem **só para consulta durante a conversa**. Não substituem
certidões nem a consulta oficial.

## Objetivos

- Uma única tela: campo de CNPJ, botão de consultar e o resultado logo abaixo.
- Resposta em até cerca de 10 segundos no caso normal.
- Cada informação mostra de onde veio (JUCEMA ou BrasilAPI) e quando foi
  consultada.
- Quando um dado faltar, a tela diz claramente o que faltou e por quê.
- Aceitar CNPJ numérico e alfanumérico (em vigor desde julho de 2026), com ou
  sem pontuação.

## Dados mostrados

São os que a consulta da JUCEMA traz, como no teste `script/consultar_jucema.py`:

- **Empresa:** nome empresarial, CNPJ, NIRE, natureza jurídica, porte,
  logradouro, bairro, CEP, município, data do ato constitutivo, início da
  atividade, capital social e capital integralizado.
- **Último arquivamento:** data, número, descrição e situação.
- **Atividades:** tipo, nome e código CNAE.
- **Filiais:** nome, NIRE e CNPJ.
- **Histórico de atos:** número, data e ato.

Além deles, a opção pelo Simples Nacional e pelo MEI, com as datas, que vem da
BrasilAPI.

## Fora do escopo (por enquanto)

- Sócios. A consulta da JUCEMA não traz essa informação.
- Telefone, e-mail, nome fantasia e outros dados que só a BrasilAPI tem.
- Login. O site fica aberto, protegido só pelo limite de consultas.
- Histórico, favoritos ou exportação de consultas.
- Consulta por nome da empresa. Só por CNPJ.
- Download de documentos ou de atos da JUCEMA.
- Juntas comerciais de outros estados.

## O que tornaria o projeto um fracasso, mesmo funcionando

- **Mostrar campo vazio sem avisar.** O conector JUCEMA testado antes fazia
  isso: atividades e atos vinham vazios em silêncio. Aqui, um dado ausente deve
  sempre aparecer como "não disponível", com o motivo.
- **Apresentar dado da BrasilAPI como se fosse oficial.** A BrasilAPI pode
  estar desatualizada. Por isso a fonte aparece sempre, e o Simples tem o botão
  para confirmar na Receita.
- **Guardar ou vazar dados.** Nenhuma consulta é armazenada, e CNPJ e sócios
  não vão para os logs.
- **Sobrecarregar a JUCEMA** ou contornar proteções de sites oficiais (como o
  captcha da Receita).

## Restrições

- **Tecnologia:** Next.js 16.5.2 (App Router, Turbopack), React 19,
  TypeScript e Tailwind CSS 4, no repositório atual (`src/app`). Antes de
  escrever código, leia os guias em `node_modules/next/dist/docs/`.
  Esta versão tem mudanças em relação a versões anteriores.
- **Hospedagem:** o site fica na Vercel, no plano gratuito, com as funções em
  São Paulo (`gru1`). A JUCEMA não aceita conexões da Vercel, nem em São Paulo
  (a conexão não abre em 10 segundos), mas aceita o Google Cloud Run em São
  Paulo, onde já roda o conector JUCEMA. Por isso, as consultas à JUCEMA passam
  por uma ponte no Cloud Run (veja "Ponte da JUCEMA").
- **Idioma:** toda a interface em português (pt-BR).
- **Privacidade:** seguir o `AGENTS.md`. Não registrar dados de clientes nem
  enviá-los a outros serviços além do necessário para a consulta.
- **Receita Federal:** a consulta oficial do Simples usa hCaptcha. Não
  automatizar nem contornar.

## Abordagens consideradas

|                   | Abordagem                                                 | Vantagens                                                                              | Desvantagens                                                                                     |
| ----------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **A (escolhida)** | Next.js com tela e API juntas, lendo a JUCEMA diretamente | Um projeto só, publicação simples na Vercel, controle total sobre os dados e os avisos | É preciso manter o código que lê o portal se a JUCEMA mudar a página                             |
| B                 | Python (FastAPI) com página simples                       | Bom para quem prefere Python                                                           | Dois mundos (API e página) para publicar e manter                                                |
| C                 | Next.js usando o conector JUCEMA do claude.ai             | Menos código para ler o portal                                                         | No teste, atividades e atos vieram vazios sem aviso, não havia sócios e o criador é desconhecido |

Para hospedar, também foi considerado um servidor próprio no Brasil (VPS). Ele
foi descartado por exigir manutenção. Depois do teste na Vercel, foi
considerado também levar o site inteiro para o Cloud Run, o que evitaria a
ponte; o usuário preferiu manter o site na Vercel. Um computador no escritório foi
descartado por não funcionar em reuniões fora dele.

## Como funciona

### Fluxo de uma consulta

1. A pessoa digita o CNPJ. A tela remove a pontuação, converte para maiúsculas
   e valida o formato e os dígitos verificadores antes de enviar. Se o CNPJ for
   inválido, avisa na hora e não consulta nada.
2. O servidor verifica o limite de consultas (ver abaixo).
3. O servidor consulta **ao mesmo tempo** a BrasilAPI e a JUCEMA, cada uma com
   tempo máximo de 15 segundos. Os atos da JUCEMA vêm numa consulta à parte,
   com 30 segundos.
4. A tela monta o resultado:
   - **A JUCEMA encontrou a empresa:** os dados da JUCEMA aparecem como
     principais. O Simples e o MEI vêm da BrasilAPI.
   - **A JUCEMA não encontrou, e a BrasilAPI indica UF diferente de MA:** mostra
     os dados da BrasilAPI com o aviso "Empresa de fora do Maranhão: dados da
     BrasilAPI".
   - **A JUCEMA não encontrou, e a empresa é do MA:** mostra os dados da
     BrasilAPI com o aviso "Não encontrada na JUCEMA".
   - **A JUCEMA falhou** (fora do ar, tempo esgotado, página mudou): mostra o
     que a BrasilAPI tiver e avisa quais partes faltaram.
   - **As duas falharam:** mensagem de erro, com a opção de tentar de novo.
   - **A JUCEMA encontrou a empresa, mas faltou uma parte** (por exemplo,
     as atividades): essa parte usa a BrasilAPI, se ela tiver o dado,
     com a fonte "BrasilAPI" na própria seção e o aviso "Não veio da JUCEMA".
     Se nenhuma das duas tiver o dado, aparece "não disponível", com o motivo.
     A fonte é indicada **por seção**, nunca só uma vez para a tela toda.
5. **Situação diferente nas duas fontes:** a situação na Junta e a situação
   cadastral na Receita (BrasilAPI) são coisas diferentes. O topo mostra as
   duas, cada uma com sua fonte (por exemplo, "JUCEMA: Extinta · Receita:
   Ativa"). Quando divergem, aparece um destaque para a equipe conferir. Para
   nome e data de abertura, a JUCEMA tem preferência.

### A tela (proposta)

```
┌───────────────────────────────────────────────────────┐
│ CMS Consulta                                          │
│ [ 12.ABC.345/01DE-35          ] [ Consultar ]         │
├───────────────────────────────────────────────────────┤
│ EMPRESA EXEMPLO LTDA                     Ativa        │
│ CNPJ 12.ABC.345/01DE-35 · Aberta em 03/05/2015        │
│                                                       │
│ Simples Nacional: Optante desde 01/01/2016            │
│ MEI: Não                                              │
│ Fonte: BrasilAPI, consultado às 14:32                 │
│ [ Confirmar na Receita ↗ ]                            │
│                                                       │
│ Cadastro      ·  Fonte: JUCEMA                        │
│ Arquivamento  ·  Fonte: JUCEMA                        │
│ Atividades    ·  Fonte: JUCEMA                        │
│ Filiais       ·  Fonte: JUCEMA                        │
│ Atos          ·  Fonte: JUCEMA                        │
│                                                       │
│ ⚠ Atos não disponíveis: a JUCEMA não respondeu.       │
└───────────────────────────────────────────────────────┘
```

O resumo da empresa e o Simples ficam no topo, porque é o que mais se usa na
conversa. O restante fica em seções logo abaixo. A tela de consulta é a página
inicial do site, e o site tem só essa tela.

O visual aprovado, construído em `src/app`:

- **Cores** de carimbo de repartição: papel `#F6F7F9`, tinta `#1C2330`, carimbo
  `#4A3FA6` (o único destaque), regular `#1E7A4C`, atenção `#A85F12` e pauta
  `#D8DCE4`, com variante para o tema escuro.
- **Fonte** Atkinson Hyperlegible Next, com algarismos tabulares: distingue O
  de 0 e l de 1, o que importa no CNPJ com letras e na leitura em voz alta.
- **Uma coluna** alinhada à esquerda. O nome da empresa é o único texto grande.
  O histórico de atos é o elemento marcante: uma linha do tempo com o ano na
  margem, e o único movimento da tela, quando os atos chegam.

### Botão "Confirmar na Receita"

Copia o CNPJ para a área de transferência e abre numa nova aba a consulta
oficial (`https://consopt.www8.receita.fazenda.gov.br/consultaoptantes`). A
pessoa cola o CNPJ e resolve o captcha. Uma mensagem curta confirma que o CNPJ
foi copiado.

### Leitura da JUCEMA

- Página: `https://portal.jucema.ma.gov.br/consulta-empresarial/f/pages/consulta-empresarial/consulta-empresarial-simples.xhtml`.
- Não tem captcha. É um sistema JSF/PrimeFaces: cada consulta precisa abrir a
  página (recebe o cookie `JSESSIONID` e o campo `javax.faces.ViewState`),
  pesquisar pelo campo `frmConsulta:nome` (requisição AJAX do PrimeFaces) e
  abrir o detalhe da empresa, que aparece numa janela com abas
  (`frmVisualizar`).
- As requisições e o formato das respostas já são conhecidos e estão no teste
  `script/consultar_jucema.py`, que serve de referência. Atividades, filiais e
  atos ficam em abas, e cada aba exige uma requisição própria.
- O histórico de atos é a parte lenta: levou de 1,4 a 19 segundos nos testes,
  variando para a mesma empresa, contra menos de 1 segundo do restante. A ordem
  dos atos de mesma data também varia entre consultas. Em empresa muito
  grande, o próprio portal pode falhar, e a tela avisa.
- Por isso, os atos têm uma rota própria (`/api/jucema/atos`), com tempo
  máximo de 30 segundos. A rota `/api/jucema` traz o restante, e a tela mostra
  esse resultado sem esperar pelos atos.
- Esse código roda **só no servidor** e fica isolado num módulo próprio. Se o
  portal mudar, só esse módulo precisa ser ajustado.
- Cada campo lido deve ser verificado. Se a página vier num formato
  inesperado, o resultado marca a parte como "não disponível" e não mostra
  vazio.

### Ponte da JUCEMA

- Serviço `jucema-ponte` no Cloud Run, região `southamerica-east1`, no projeto
  do Google Cloud em que já roda o conector JUCEMA. O código fica em `ponte/` e
  reaproveita `src/lib/jucema.ts`.
- Atende `POST /jucema` e `POST /jucema/atos`, com o CNPJ no corpo, e só com a
  chave secreta no cabeçalho `Authorization`. Sem a chave, responde 401, para a
  ponte não ficar aberta a qualquer um.
- Na Vercel, as variáveis `JUCEMA_PONTE_URL` e `JUCEMA_PONTE_CHAVE` ligam o
  repasse. Sem elas, o próprio Next.js consulta a JUCEMA, o que funciona na
  máquina de quem desenvolve.
- A chave nunca vai para o repositório.

### BrasilAPI

- `https://brasilapi.com.br/api/cnpj/v1/{cnpj}`: dados cadastrais,
  atividades, UF, opção pelo Simples e pelo MEI, com as datas. Os sócios (`qsa`)
  e os demais dados fora do escopo são descartados no servidor.
- A data de exclusão do Simples pode ser futura. Nesse caso, a tela mostra
  "Optante, com exclusão prevista para" e a data.
- Aceita o formato do CNPJ alfanumérico: um CNPJ fictício com letras voltou
  como "não encontrado", e não como inválido.
- Recusa (403) pedidos com o identificador padrão do Node. As requisições se
  identificam como `cms-consulta`.

### Limite de consultas

- **10 consultas por minuto por pessoa** (identificada pelo IP) e **300 por
  dia no total** (o dia vira à meia-noite de Brasília).
- Contagem no Upstash Redis, integrado à Vercel. Para guardar o mínimo, a chave
  usa um hash do IP, não o IP em si, e expira sozinha (o contador por pessoa em
  alguns minutos, o diário no dia seguinte). Nenhum CNPJ é guardado.
- Ao atingir o limite, a tela diz em português quando será possível consultar
  de novo.
- Se o Upstash estiver fora do ar, a consulta é liberada, para não travar a
  equipe numa reunião.

### Privacidade e logs

- Nada da consulta é armazenado: nem CNPJ, nem resultado, nem histórico.
- Os logs registram só falhas técnicas (por exemplo, "JUCEMA: tempo
  esgotado"), sem CNPJ, nome de empresa ou sócios.
- O navegador não guarda o resultado depois que a aba é fechada.

## Riscos conhecidos

- **A JUCEMA pode passar a bloquear também o Google Cloud.** Hoje ela bloqueia
  a Vercel (AWS), mas aceita o Cloud Run em São Paulo. Se isso mudar, a ponte e
  o conector param juntos, e os avisos de "não disponível" mostram o problema.
- **O portal da JUCEMA pode mudar** e quebrar a leitura. Os avisos de "não
  disponível" evitam que isso passe despercebido.
- **A BrasilAPI pode estar defasada** em relação à Receita. Isso é mitigado
  pela fonte sempre visível e pelo botão de confirmação.

## Decidido pelo usuário

- Abordagem A, Next.js (versão atualizada para 16.5.2 por segurança), na
  Vercel, no plano gratuito: o uso não é comercial, e 300 consultas por dia
  bastam.
- Consultas à JUCEMA por uma ponte no Google Cloud Run, em São Paulo.
- Dados mostrados: os que a consulta da JUCEMA traz, mais Simples e MEI. Sem
  sócios.
- Simples: resultado da BrasilAPI na hora, com a fonte, e o botão "Confirmar
  na Receita".
- Empresas de fora do MA e JUCEMA fora do ar: usar a BrasilAPI e avisar.
- Aceitar CNPJ alfanumérico.
- Não guardar histórico.
- Acesso só para funcionários da CMS. Por enquanto sem login, com limite de
  10 por minuto por pessoa e 300 por dia no total.

## Escolhas do Claude (podem ser corrigidas)

- Consultar a BrasilAPI e a JUCEMA ao mesmo tempo, para ganhar velocidade.
- Tempo máximo de 15 segundos por fonte, exceto o histórico de atos da
  JUCEMA, com 30 segundos.
- Usar hash do IP no contador do limite.
- Liberar a consulta se o contador estiver fora do ar.
- Resumo e Simples no topo da tela.
- Quando a JUCEMA não trouxer uma parte, completar com a BrasilAPI e indicar
  a fonte em cada seção.
- Mostrar as duas situações (Junta e Receita) no topo e destacar quando
  divergem.
- Construir em duas etapas: primeiro a tela com a BrasilAPI, o limite de
  consultas e o Simples, sem depender da JUCEMA; depois a leitura da JUCEMA,
  com base no teste em Python.
- Proteger a ponte com uma chave secreta compartilhada com a Vercel.
- A busca da JUCEMA aceita CNPJ numérico. Falta verificar o alfanumérico. Se a
  busca trouxer mais de um resultado, usar o que tiver o CNPJ exato; se não
  trouxer nenhum, tratar como "não encontrada".

## A critério de quem construir

- A organização dos componentes e dos módulos.
- Os testes: no mínimo, a validação de CNPJ (numérico e alfanumérico) e a
  leitura da JUCEMA com respostas capturadas e salvas como exemplo.
- Detalhes de formatação (datas, máscaras, capitalização).
