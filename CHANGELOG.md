# Changelog

## 2.19.0 — 31/12/2026

- Interior: botão **Apresentação (PowerPoint)**, ao lado de Resumo executivo. Baixa 1 slide no modelo "Intensificação acionamento Top GC" com os números do filtro atual: arrecadado x faturado acumulado, meta recuperável x recuperado, os 4 cards do mês (faturado, arrecadado, saldo de conta, saldo vencido), situação de cobrança (pagaram, em dia, vencidas, pela coluna Ação), tabela das matrículas vencidas, ação de cobrança por cidade, resumo executivo e acompanhamento com o Denis (leitura). As notas do slide trazem os valores exatos. A biblioteca PptxGenJS 3.12.0 é carregada do jsDelivr (com SRI) só ao clicar. Arquivo `Intensificacao_Acionamento_Top_GC_Interior_DD-MM.pptx`.

## 2.18.0 — 31/12/2026

- Leste: botão **Apresentação (PowerPoint)**, que baixa 1 slide no modelo "Intensificação acionamento Top GC" com os números do filtro atual: arrecadado x faturado acumulado, meta recuperável, os 4 cards do mês, funil dos acionamentos (acionadas, com retorno, pagaram no mês, previsões não pagas), quadro por responsável, retorno, previsões não cumpridas, resumo executivo e próximo passo. As notas do slide trazem os valores exatos. A biblioteca PptxGenJS é carregada do jsDelivr só ao clicar.

## 2.17.5 — 30/12/2026

- Leste - Público Municipal: a leitura gravada (navegador e `painel_municipal_dados.json`) leva a versão do leitor. Quando o painel é atualizado, ele **relê a pasta sozinho** em vez de mostrar o resultado gravado pela versão anterior (que ainda não somava os grupos de fatura das subpastas).

## 2.17.4 — 30/12/2026

- Leste - Público Municipal: cada **subpasta** é um grupo próprio. As pastas `Fatura de ciclo (65)`, `(401 a 421)` e `(501 a 520)` têm arquivos com o mesmo nome (`Fatura de ciclo 2026.zip`, `Fatura de ciclo 12-2026.csv`) e antes só um grupo era lido por mês; agora os grupos são **somados** e só se descarta o arquivo repetido dentro da mesma pasta (solto x ZIP). O "ver detalhes" mostra a pasta de cada arquivo.
- As matrículas vêm **só do arquivo Base Cadastral**: outras planilhas com NUM_LIGACAO (ex.: a base do GC 10k na subpasta do Leste) são ignoradas. O débito em aberto usa o arquivo cujo nome tem **Saldo**.

## 2.17.3 — 30/12/2026

- Leste - Público Municipal: cada arquivo de **Fatura de ciclo** conta no **mês do ciclo do nome do arquivo** (`Fatura de ciclo MM-AAAA`). Antes, linhas com referência de outro mês dentro de um arquivo mais novo (ex.: a fatura de dezembro com contas refaturadas de meses anteriores) podiam tomar o lugar do faturamento inteiro daqueles meses, deixando Jan–Nov quase zerados. O resumo "ver detalhes" avisa quantas linhas tinham referência de outro mês.

## 2.17.2 — 30/12/2026

- Leste - Público Municipal: novo filtro **Utilização** (coluna `UTILIZACAO` da Base Cadastral: Público Municipal, Público Estadual, Hospitais e Clínicas, Comercial…), com a quantidade de matrículas de cada uma. Todos os indicadores, gráficos, caixas de cidade, entradas do dia e a meta seguem o filtro; a coluna também vai no Excel.

## 2.17.1 — 29/12/2026

- Leste: meta recuperável de **dezembro/2026 fixada em R$ 1,82 mi** (vale para a visão sem filtro de responsável ou macro cluster; com filtro, a meta é a soma das matrículas filtradas). A caixa mostra "meta fixada em …".

## 2.17.0 — 29/12/2026

- Leste: **meta recuperável fixa no mês**. A matrícula que fica em Cobrança direta ou Análise interna entra na meta do mês com o valor que tinha ao entrar (saldo vencido + arrecadado no mês até ali) e fica até o fim do mês, mesmo que pague, mude de ação ou o saldo vencido seja atualizado. Quem entra depois, numa base mais nova, é somado. O registro fica neste navegador e vai junto no `painel_leste_gc10k_dados.json` e no retrato HTML; o botão **Importar acionamentos (JSON)** também traz a meta do mês.

## 2.16.1 — 29/12/2026

- Leste: **faturamento sem repetição** — se a mesma matrícula aparece em mais de um arquivo de faturamento do mesmo mês (por exemplo, uma Fatura de ciclo antiga na raiz da pasta e a da subpasta do ciclo), vale o arquivo mais recente. A linha de status avisa quanto foi descartado, e a lista de arquivos (passe o mouse) mostra o total de cada arquivo.
- Leste: a **meta recuperável** mantém as matrículas de Cobrança direta que quitaram o vencido e passaram para Monitoramento; o que pagaram conta na meta e no recuperado.

## 2.16.0 — 29/12/2026

- Leste: **pasta base com arquivos brutos**. Conectando a pasta base (com as subpastas Arrecadação, Faturamento e Top GC10k Leste e o arquivo Saldo de contas - Vencido), o painel lê a planilha GC 10k para a lista de matrículas e usa os arquivos brutos para a **arrecadação** (Acomp. de Arrecadação R1/R4 do mês e ZIPs dos meses passados), o **faturamento** (Fatura de ciclo de cada pasta, somadas), o **último pagamento** e o **saldo vencido**. ZIPs de outros anos são ignorados.
- Leste: o JSON de **tratativas** da pasta é lido sozinho: matrícula da base com tratativa, pagamento no mês e sem acionamento passa a acionada (canal Tratativa) e conta na meta.
- Leste: a linha de status mostra de onde vieram os números (passe o mouse para ver os arquivos). O `painel_municipal_dados.json` da mesma pasta não força nova leitura.

## 2.15.4 — 23/12/2026

- Leste: botão **Importar acionamentos (JSON)**, que junta ao painel os acionamentos de um arquivo `painel_leste_gc10k_dados.json` escolhido na hora (sem depender da pasta conectada). Ao abrir a pasta pelo modo alternativo (seleção de pasta sem conexão), o JSON que estiver nela também é lido.

## 2.15.3 — 23/12/2026

- Leste: o arquivo `painel_leste_gc10k_dados.json` da pasta passa a ser **juntado** com os acionamentos do navegador, matrícula por matrícula (vale o registro mais recente). Antes valia o lado gravado por último inteiro, e um arquivo copiado para a pasta podia ser ignorado e sobrescrito pelos dados do navegador. Mostra aviso com quantos acionamentos vieram do arquivo.

## 2.15.2 — 23/12/2026

- Leste: pagamento na base **no mesmo mês do acionamento** (mesmo antes da data do acionamento) passa a contar como retorno ("Pagamento identificado").
- Leste: na **Meta recuperável**, o valor pago no mês por matrículas acionadas que saíram da Cobrança direta/Análise interna entra no recuperado; o valor da meta não muda.

- Leste: todas as etiquetas do **Consolidado de acionamentos** ficaram clicáveis (Acionadas, Pendentes, Com retorno, Pagamento identificado, Aguardando retorno, Sem retorno +5 dias), abrindo a lista das matrículas com data, dias, canal, o que foi feito, status e retorno.

## 2.15.1 — 22/12/2026

- Leste: a etiqueta **Acionadas sem retorno e sem pagamento** não mostra mais matrículas que tiveram arrecadação no mês vigente (o pagamento podia ter caído antes da data do acionamento).

## 2.15.0 — 22/12/2026

- Leste (Acionamento GC 10K): **abre sozinho e grava tudo**. A última leitura da planilha fica gravada neste navegador; nas próximas visitas o painel abre na hora com ela, confere se há arquivos novos na pasta e só relê quando algo mudou. A leitura e os **registros de acionamento** também são gravados na própria pasta, no arquivo `painel_leste_gc10k_dados.json` (quem abrir a mesma pasta em outro navegador ou computador vê os mesmos dados e acionamentos; vale a versão gravada por último). Botões **🔄 Atualizar da pasta** (quando o navegador pedir permissão de novo) e **Esquecer pasta**.
- Leste: etiqueta clicável **Acionadas sem retorno e sem pagamento** no Consolidado de acionamentos, com a lista das matrículas acionadas que não tiveram retorno nem pagamento na base depois do acionamento (data, dias, canal, o que foi feito, último pagamento e saldos).

## 2.14.1 — 22/12/2026

- Introdução: botão do Leste - Público Municipal com **LESTE** em destaque e "PÚBLICO MUNICIPAL" numa linha menor, na mesma altura dos outros botões.

## 2.14.0 — 22/12/2026

- Leste - Público Municipal **lembra a pasta**: no Chrome/Edge o botão 📂 Abrir pasta grava a pasta escolhida; nas próximas visitas o painel abre sozinho com a última leitura (guardada no navegador) e confere se há arquivos novos — só relê a pasta quando algo mudou.
- O resultado da leitura também é gravado **na própria pasta**, no arquivo `painel_municipal_dados.json` (abre na hora em outro navegador/computador que use a mesma pasta, se os arquivos forem os mesmos).
- Botões **🔄 Atualizar da pasta** (quando o navegador pedir permissão de novo) e **Esquecer pasta**.

## 2.13.2 — 22/12/2026

- Leste - Público Municipal: link **‹ Voltar à introdução** no topo, como nos outros painéis.

## 2.13.1 — 22/12/2026

- Painel `/municipal/` passa a se chamar **Leste - Público Municipal** (título, cabeçalho, botão da introdução e Excel).

## 2.13.0 — 22/12/2026

- Novo painel **Público Municipal** em `/municipal/` e botão na introdução. Abre vazio e lê a pasta do computador (Base Cadastral, Faturas de ciclo, Acomp. de Arrecadação R1/R4 e Saldo de contas; CSV, Excel e ZIP), tudo no navegador.
- Faturamento por ciclo (grupo 76 somado), arrecadação por mês do arquivo (R1 + R4; `R4-N` = mês N), separação **vigente x recuperado** pelo vencimento, débito pelo Saldo_total.
- Meta prevista do mês (média ponderada dos 3 últimos meses fechados) x arrecadado até a data do último pagamento; entradas do dia por agrupamento (FATURAO); filtros de ano, mês, cidade e agrupamento; botão **Salvar HTML com estes dados** para o retrato com números.

## 2.12.0 — 16/12/2026

- Painel Interior: a **meta recuperável do mês** passa a ser automática (sai o botão "Definir meta com esta base"). Toda matrícula com saldo vencido no mês entra na meta; se outra vencer numa base mais nova, entra também, e quem paga continua na meta.
- Por matrícula: **recuperado** = arrecadado no mês depois que ela entrou na meta; **meta** = saldo vencido de hoje + recuperado; **falta** = saldo vencido de hoje. O % sobe conforme a arrecadação entra e se ajusta quando o vencido cresce.
- A lista de quem entrou no mês (com a data de entrada) fica no navegador e vai junto no retrato HTML; mês novo começa uma meta nova. A lista da meta mostra "Entrou em" e "Vencido ao entrar".
- Conferido com as bases de 23/10, 27/10 e 28/10: 0,0% → 47,7% → 43,2% (R$ 33.114,44 de R$ 76.570,60; a Princesa de Comestíveis venceu e entrou em 28/10).

## 2.11.0 — 16/12/2026

- Painel Interior: barra **Meta recuperável no mês x recuperado até DD/MM** abaixo de Arrec x Fat. acumulado, no modelo da do Leste. No início do mês, o botão **Definir meta com esta base** guarda como meta as matrículas com saldo vencido (valor do vencido e o arrecadado do mês naquele momento). A cada base nova, o recuperado é o que essas matrículas pagaram no mês depois da definição, limitado à meta de cada uma; mostra % atingido, quantas já pagaram e quanto falta. Clicar abre a lista (Recuperada, Parcial, Sem pagamento) com meta, recuperado, falta e vencido hoje.
- A meta fica guardada no navegador (`localStorage`) e vai junto no retrato HTML; **Limpar meta** apaga a guardada.
- A Superintendência passa a se chamar **Interior** no painel, na introdução, nos PDFs e nos nomes dos arquivos baixados (`TopGC_Interior_...`).
- Conferido com as bases de 23/10 (meta: 10 matrículas, R$ 69.996,62) e 28/10 (recuperado R$ 33.114,44, 47,3%).

## 2.10.1 — 16/12/2026

- Painel Leste: sai a etiqueta **Prev. pagamento** do Consolidado de acionamentos (a data e o detalhe da previsão continuam na tabela e no Excel).

## 2.10.0 — 16/12/2026

- Painel Leste: barra **Meta recuperável no mês x recuperado** abaixo de Arrecadação x Faturamento. A meta é o saldo vencido das matrículas em **Cobrança direta** e **Análise interna** somado ao que elas já arrecadaram no mês (para a meta não encolher quando pagam); o recuperado é o arrecadado no mês por essas matrículas, até a data do último pagamento da base. Mostra % atingido, quantas já pagaram e quanto falta; clicar abre a lista das matrículas.

## 2.9.0 — 11/12/2026

- Painel Leste: o painel **lembra a pasta conectada** neste navegador (só a referência, no IndexedDB, como no Interior Lagos). Nas próximas visitas ele abre sozinho, quando o navegador já liberou a leitura, ou mostra o botão **Reabrir pasta** para liberar com um clique. O botão Conectar pasta passa a se chamar **Trocar pasta** quando há uma pasta lembrada.

## 2.8.0 — 10/12/2026

- Painel Leste: a tabela e o Excel do **Consolidado de acionamentos** ganham a arrecadação de cada um dos 3 meses anteriores, a **Média 3 meses** (projeção do mês vigente), o arrecadado no mês e quanto **falta**.

## 2.7.0 — 10/12/2026

- Painel Leste: as caixas de **Quem acionar** mostram a projeção do mês vigente (média arrecadada nos 3 meses anteriores) e quanto já entrou; as listas de matrículas ganham a arrecadação de cada um dos 3 meses, a **Média 3 meses** (= projeção), **Falta** e o indicador de % atingido.
- Painel Leste: caixa **Projeção de arrecadação** por macro cluster. Usa a média dos 3 meses anteriores ao mês vigente (pagantes por mês, faturado médio, % arrecadado e arrecadação média) como projeção do mês, e compara com o que já foi arrecadado: % atingido e quanto falta. Segue o filtro de Mês e os demais filtros. Clicar num macro cluster (ou no total) abre as matrículas com quantos dos 3 meses pagaram, média arrecadada, arrecadado no mês e quanto falta.

## 2.6.0 — 10/12/2026

- Painel Leste: o Excel da fila ganha a coluna **Data de Previsão de pagamento** (data) ao lado de **Previsão de pagamento**, que passa a ser o texto do detalhe (ex.: "Ref. 10 paga no dia 11/12"). O registro da matrícula tem os dois campos.
- Importar retorno: lê as duas colunas; arquivos antigos, com a data em "Previsão de pagamento", continuam funcionando. Linha com data de retorno ou previsão e sem texto de retorno passa a contar como **Com retorno**.
- Dias sem retorno não fica mais negativo quando a data do acionamento é futura.

## 2.5.0 — 10/12/2026

- Painel Leste: botão **Importar retorno (Excel)** no Consolidado de acionamentos. Lê o mesmo Excel baixado no painel, preenchido pelo responsável (Data do acionamento, O que foi feito, Data do retorno, Retorno do acionamento, Previsão de pagamento), mostra o que muda e grava. Campo vazio no arquivo não apaga o que já está registrado; quem tem data de acionamento passa para Acionado. Aceita datas como data do Excel ou texto dd/mm/aaaa.

## 2.4.3 — 04/12/2026

- Painel Leste: o arquivo gerado por **Baixar painel com números (HTML)** passa a levar os **registros de acionamento** (status, datas, canal, retorno e previsão de pagamento). Antes ele saía só com os números da planilha, e o Consolidado de acionamentos ficava vazio.
- No arquivo, a linha de status mostra quantos acionamentos foram levados. O que for registrado depois, dentro do arquivo, fica só no navegador de quem abriu e não se mistura com o painel online.

## 2.4.2 — 04/12/2026

- Introdução: o botão **Baixar painel com números (HTML)** voltava erro ("e.replace is not a function") ao gerar o painel **Leste**, com qualquer nome de arquivo. Desde a 2.0.0 o Leste passava a planilha ao leitor de Excel de um jeito que não funciona quando o painel roda dentro da página de introdução. Agora a leitura é a mesma do Interior Lagos.
- Introdução: o seletor também aceita planilhas **.xlsm**, como os painéis.

## 2.4.1 — 04/12/2026

- Painel Leste: matrículas sem responsável na planilha (Massivo, Social e sem macro cluster) passam a ficar com **Camila** também no GitHub, como no painel do Claude.

## 2.4.0 — 04/12/2026

- Painel Leste: mensagem própria para **órgãos públicos** (caixa com 70% ou mais de matrículas do macro cluster Público ou de categoria pública): pede a etapa do processo de pagamento (empenho, liquidação, ordem bancária), a previsão de pagamento, pendências que travam o pagamento e o contato do financeiro ou do gestor do contrato.

## 2.3.0 — 04/12/2026

- Painel Leste: o **Excel** das caixas de Quem acionar e das listas sai num layout fixo de 17 colunas — Matrícula, Cliente, Macro cluster, Responsável, Ação, Status arrecadação, Próx. vencimento, Situação próx. venc., Faturado mês, Arrecadado mês, Saldo de conta, Saldo vencido, Data do acionamento, O que foi feito, Data do retorno, Retorno do acionamento e Previsão de pagamento —, com datas como data do Excel, valores com 2 casas e filtro no cabeçalho.
- Painel Leste: a etiqueta **Pendentes** do Consolidado mostra só a quantidade, sem valor.
- Painel Leste: o **saldo vencido** passa a vir da aba `Saldo_Vencido` da planilha (a estimativa só é usada sem essa aba); o cartão Vencidas em aberto mostra o saldo vencido.
- Painel Leste: a ação de nível 2 passa a se chamar **Oportunidade de incremento**, como na planilha (antes Inadimplência).
- Painel Leste: a tabela de responsáveis por macro cluster e a ordem das caixas vêm da coluna Responsavel da planilha.
- Painel Leste: o mês de referência segue o último mês com valor na planilha (inclui dezembro quando houver).
- Painel Leste: mensagem própria para o **Projuris** (clientes em processo judicial): pede número e fase do processo, se há decisão que impeça cobrança ou corte, se a dívida do processo inclui as faturas vencidas e a liberação para a ação de cobrança.
- Painel Leste: mensagem própria para a **ação de campo com a fiscalização** quando a caixa é de Massivo, Social ou sem macro cluster — endereço, situação da ligação e categoria de cada matrícula, roteiro do que verificar na vistoria e pedido de retorno com constatação e providência.
- Painel Leste: sai o botão geral **Mensagem de acionamento** do topo; a mensagem é gerada pelo botão **Mensagem** de cada caixa de Quem acionar.

## 2.2.0 — 03/12/2026

- Painel Leste: botão **Desfazer acionamento** no detalhe da matrícula e nas listas de status (Acionado, Em negociação…) de cada caixa; pede um segundo clique para confirmar e devolve as matrículas para Pendente.
- Painel Leste: em **Quem acionar**, os botões **Mensagem** e **Excel** passam a usar só as matrículas **pendentes** das ações marcadas (as já acionadas ficam de fora), e os status do rodapé de cada caixa (Pendente, Acionado…) abrem a lista daquelas matrículas.
- Painel Leste: botão **Pendentes** no Consolidado de acionamentos, com as matrículas a acionar (Cobrança direta, Análise interna, Oportunidade de incremento) que ainda não foram acionadas, da ação mais grave para a mais leve; nova etiqueta **Pendentes** com a quantidade.

## 2.1.0 — 03/12/2026

- Painel Leste: saem os filtros **Ação** e **Acionamento**; entra o filtro de **Mês** (Ano, padrão, ou um mês). Com um mês escolhido, a barra Arrecadação x Faturamento, os cartões Faturado/Arrecadado, as listas dos cartões, o Top arrecadação e o Excel usam só aquele mês. Saldos, ações e acionamentos não mudam (posição atual da base).

## 2.0.0 — 03/12/2026

- **Painel Leste substituído** pelo painel **Acionamento GC 10K** (base "Base GC 10k Garantia de Receita", aba `base_GC_10k`). O painel Top GC 15K (até 1.5.1) fica no histórico do repositório.
- Abre vazio: **Conectar pasta** ou **Abrir planilha**; leitura só no navegador, nenhum dado no repositório.
- Quem acionar por macro cluster e responsável, com critério ao passar o mouse, lista ao clicar e seleção das ações para Mensagem e Excel.
- Mensagem de acionamento com saldo vencido estimado e botão **Confirmar acionamento**; Consolidado de acionamentos com retorno, previsão de pagamento e **Pagamento identificado** pela aba `Arr_Vigente`.
- Ações com nomes executivos: Cobrança direta, Análise interna, Oportunidade de incremento, Monitoramento e Adimplente. Cobrança direta sem saldo vencido passa para Monitoramento.
- Top arrecadação (acumulado do ano), gráficos Faturamento x Arrecadação (Δ mensal) e Pareto por macro cluster.
- Registros de acionamento salvos no navegador (`localStorage`). O retrato em HTML da página de introdução continua funcionando para o Leste.

## 1.5.1 — 25/11/2026

- Painel Leste: "Matrículas N" no rodapé dos cartões ficou clicável e baixa em Excel a base do filtro atual (mesmo arquivo do botão "Baixar base (Excel)").

## 1.5.0 — 25/11/2026

- Painel Leste: o **saldo vencido não inclui mais a fatura que ainda vai vencer** nem pagamentos dos últimos 5 dias que o saldo ainda não baixou. Os dois são calculados da aba "Arrecadação" do próprio arquivo (vencimento estimado pelo histórico de pagamentos de cada matrícula; data-base = dia seguinte ao último pagamento).
- Excel com as colunas "A vencer (estimado)" e "Pago nos últimos 5 dias, não baixado"; "Saldo de conta - parcelado (planilha)" mostra o valor antes desses descontos.
- Novas funções `lerArrecadacao` e `marcarAVencer` em `leste/js/calculos.js`.
- Base de 25/11/2026 (saldo atualizado): vencido de R$ 31,9 mi para R$ 26,4 mi; clientes "Em dia/Adiantado" com vencido de 71 para 14; CRÍTICA 36 · ALTA 5 · MÉDIA 34 · BAIXA 11 · REGULAR 116. Igual ao painel do Claude.

## 1.4.0 — 25/11/2026

- Painel Leste: **saldo vencido estimado** quando o "Saldo PARC" da planilha não fecha. Regra: saldo vencido = saldo de conta – parcelado; se esse valor passar de 1,5 vez (faturas em aberto NFC + NFA × faturamento médio/mês), o vencido passa a ser faturas em aberto × faturamento médio/mês.
- Essas matrículas aparecem com a etiqueta "vencido estimado" na lista; o Excel ganhou as colunas "Vencido estimado" e "Saldo de conta - parcelado (planilha)"; o quadro "Critérios e dados faltantes" lista as matrículas para corrigir o "Saldo PARC".
- Nova função `saldoVencido` em `leste/js/calculos.js`.
- Base de 25/11/2026: 14 matrículas estimadas; vencido total de R$ 31,8 mi para R$ 28,5 mi; 4 matrículas mudam de prioridade (CRÍTICA 36 · ALTA 5 · MÉDIA 38 · BAIXA 21 · REGULAR 102).

## 1.3.2 — 17/11/2026

- Painel Leste: botão de **download em Excel** no card **Saldo vencido**, igual ao do Interior Lagos. Baixa as matrículas com saldo vencido (da maior para a menor dívida), respeitando os filtros (abas "Matrículas" e "Critério"). Arquivo `TopGC_Leste_Saldo_Vencido_<AAAA-MM>.xlsx`.
- Título do card encurtado para "Saldo vencido". Clicar no restante do card continua abrindo a lista.
- Conferido com a base de 30/10/2026: 163 matrículas, R$ 31.776.745,62.

## 1.3.1 — 16/11/2026

- Painel Interior Lagos: botão de **download em Excel** no card **Saldo vencido**. Baixa as matrículas com saldo vencido (da maior para a menor dívida), respeitando os filtros, no mesmo formato do Excel por prioridade (abas "Matrículas" e "Critério"). Arquivo `TopGC_InteriorLagos_Saldo_Vencido_<AAAA-MM>.xlsx`.
- Título do card encurtado para "Saldo vencido". Clicar no restante do card continua abrindo a lista.

## 1.3.0 — 05/11/2026

- Painel Interior Lagos: novo **filtro de Mês** (seleção múltipla, antes de Município). Faturado, arrecadado, % arrecadado, gráficos, médias, status de arrecadação, prioridade, Top 20, listas, Excel e PDF passam a usar só os meses marcados. Cards "do mês" e "Mês de referência" mostram o último mês marcado.
- Saldo de conta, parcelado, vencido e a vencer não mudam com o filtro (são a posição atual da base).
- Novas funções `recortarMeses` e `nomePeriodo` em `top100/js/calculos.js`; período não contínuo aparece como "jan, set, out/2026".
- Conferência com a base de 29/10/2026: sem filtro de mês, mesmos números da versão 1.2.0.

## 1.2.0 — 30/10/2026

- Botão **Baixar painel com números (HTML)** na página de introdução: escolhe o painel (Leste ou Interior Lagos) e a pasta, e baixa um arquivo .html único com o painel e os dados, para enviar por e-mail/Teams. Quem abre vê os números sem conectar pasta.
- O arquivo é montado no navegador a partir do próprio painel (mesmos cálculos); abre em "modo retrato", com aviso de que contém dados de clientes e sem os botões de pasta.
- `.gitignore` bloqueia arquivos de retrato (`TopGC_*_Painel_*.html`).

## 1.1.1 — 30/10/2026

- Link "‹ Painéis" no topo dos painéis Leste e Interior Lagos, para voltar à página de introdução.

## 1.1.0 — 30/10/2026

- Nova página de introdução no endereço principal ("Acompanhamento Grande Cliente"), no modelo da página "Painéis Top GC", com as caixas LESTE e INTERIOR LAGOS.
- Painel Leste passou para `/leste/` (sem mudança de visual ou cálculo).
- Novo painel **Top GC Interior Lagos v2.0** em `/top100/`, sem dados embutidos: abre vazio, conecta pasta, ajustes manuais pelo `ajustes.xlsx`, cálculos em `top100/js/calculos.js`. Removida a lista fixa de ajustes (matrículas do Leste) e o texto que a citava. Conferência com a base de 30/10/2026: diferença zero.
- Imagem de fundo da introdução como arquivo (`img/fundo-intro.webp`).

## 1.0.1 — 30/10/2026

- Ícone da aba do navegador trocado pelo símbolo "ae" azul da Águas do Rio (32, 192 e 180 px para celular).

## 1.0.0 — 30/10/2026

Primeira versão publicada no GitHub, a partir do painel original (artefato com dados embutidos).

- Removidos todos os dados embutidos: base de matrículas, meses, nome do arquivo de origem, lista de ajustes manuais e observações fixas da base de 30/10/2026.
- Painel abre vazio, com a estrutura visível, "—" nos cartões e o aviso "Nenhuma pasta conectada".
- Conexão de pasta: `showDirectoryPicker` (Chrome/Edge) com alternativa `webkitdirectory`; lê subpastas; botões Conectar/Trocar, Recarregar, Desconectar e Abrir planilha.
- Reconhecimento da base pelas colunas e dos ajustes manuais pelo nome (`ajuste`) e pelas colunas; erros dizem o que falta.
- Ajustes manuais passam a vir do arquivo `ajustes.xlsx` na pasta de dados.
- Não guarda dados no navegador; só a referência da última pasta. A cópia antiga da base (`dados_v2`) é apagada ao abrir.
- Aceita apenas .xlsx e .xls (CSV não funcionava com o cabeçalho de meses).
- Cálculos separados em `js/calculos.js` (funções puras), com a mesma lógica do original; código sem efeito removido.
- Código dividido em `index.html`, `css/`, `js/`, `img/`; logo como arquivo.
- jsPDF passou do jsdelivr para o cdnjs; Chart.js, SheetJS e jsPDF com versão fixa e SRI.
- Conferência com a base de 30/10/2026: diferença zero em todos os indicadores.
