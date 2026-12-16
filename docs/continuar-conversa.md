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

## Pendente: escolher como construir

- **A. Next.js (TypeScript)**, tela e API juntas, lendo a JUCEMA diretamente
  (recomendada pelo Claude).
- **B. Python (FastAPI)** com uma página simples.
- **C. Next.js usando o conector JUCEMA atual** do claude.ai.

## Propostas do Claude, ainda não confirmadas

- Empresa de fora do Maranhão: mostrar os dados da BrasilAPI, com a fonte.
- JUCEMA fora do ar: mostrar o que a BrasilAPI tiver e avisar o que faltou.
- Aceitar CNPJ com letras.
- Não guardar histórico das consultas.

## O que foi verificado

- **Consulta de optantes** (https://consopt.www8.receita.fazenda.gov.br/consultaoptantes):
  usa hCaptcha invisível. Um envio sem o captcha retornou "Impedido por proteção
  Captcha. Erro na validação do Token." Não contornar essa proteção.
- **BrasilAPI** (`https://brasilapi.com.br/api/cnpj/v1/{cnpj}`): respondeu com
  opção pelo Simples e pelo MEI, datas e sócios (`qsa`). Pode estar defasada em
  relação à consulta oficial.
- **Portal da JUCEMA:** não respondeu a partir do Codespace, que sai pelos EUA.
  Suspeita, não confirmada, de bloqueio a acessos de fora do Brasil.
- **Conector JUCEMA:** em um teste, trouxe os dados cadastrais, mas atividades e
  atos vieram vazios, sem aviso, e não há campo de sócios. Criador desconhecido.
- **`reverse-api-engineer`:** não estava instalado no Codespace. Pedir
  autorização antes de instalar.

## Próximos passos

1. O usuário escolhe A, B ou C.
2. Confirmar que o portal da JUCEMA abre na máquina dele.
3. Escrever o documento do projeto e obter a aprovação antes de programar.
4. Capturar a consulta da JUCEMA com o `reverse-api-engineer`.
