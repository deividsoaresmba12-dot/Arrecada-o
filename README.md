# Acompanhamento Grande Cliente — Águas do Rio

Página de introdução com dois painéis de faturamento, arrecadação e cobrança:

| Endereço | Painel |
|---|---|
| `/` | Introdução: escolha da superintendência |
| `/leste/` | **Leste** — acionamento da cobrança GC 10K (Garantia de Receita) da Superintendência Leste |
| `/top100/` | **Interior** — Top GC Interior v2.0 |
| `/municipal/` | **Leste - Público Municipal** — faturamento, arrecadação e débito das prefeituras por cidade e por agrupamento (FATURAO) |

**Os painéis abrem vazios.** Não há nenhum dado no repositório. As informações aparecem só depois que você conecta uma pasta do seu computador com a planilha. Tudo é processado **no seu navegador**: nenhum dado é enviado para servidor, e nenhum dado é salvo no navegador. O painel guarda apenas a referência da última pasta conectada, sem o conteúdo, para facilitar a próxima abertura; o botão **Desconectar** apaga essa referência.

Versão atual: **2.19.0** (ver [CHANGELOG](CHANGELOG.md)).

## Como usar

1. Abra o painel (GitHub Pages do repositório).
2. Clique em **Conectar pasta** e escolha a pasta onde está a planilha (pode ser a pasta do SharePoint sincronizada pelo OneDrive). Subpastas também são lidas.
3. O navegador pede permissão de leitura. Depois disso o painel mostra:
   - o nome da pasta e a data/hora da carga;
   - qual arquivo foi usado como base e qual foi usado como ajustes manuais;
   - avisos de colunas opcionais que estejam faltando.
4. Botões:
   - **Recarregar**: lê a pasta de novo (use depois de atualizar a planilha).
   - **Trocar pasta**: escolhe outra pasta.
   - **Desconectar**: limpa a tela e esquece a pasta.
   - **Abrir planilha**: alternativa sem conectar pasta; escolha a planilha (e, se quiser, o `ajustes.xlsx`).
   - **Resumo executivo** (PDF de 1 página), **Apresentação (PowerPoint)** de 1 slide no modelo "Intensificação acionamento Top GC" (Leste e Interior), **Excel por prioridade**, **Excel do saldo vencido** (botão no card, só no Interior) e, no Leste, **Baixar base (Excel)**: gerados no próprio navegador.

Na próxima vez que abrir o painel, ele mostra a última pasta usada; clique em **Recarregar** para permitir a leitura de novo.

## Compartilhar os números (arquivo HTML)

Na página de introdução, clique em **Baixar painel com números (HTML)**, escolha o painel e a pasta com a planilha. O navegador baixa um arquivo como `TopGC_Leste_Painel_2026-10.html`. Quem abrir esse arquivo vê o painel completo com os números (filtros, listas, Excel e PDF funcionam), sem conectar pasta.

- O arquivo **contém dados de clientes**: compartilhe só internamente e **nunca** suba esse arquivo para o GitHub (o `.gitignore` já bloqueia).
- É um retrato do momento: para números novos, gere outro arquivo.
- No Leste, o arquivo leva também os **registros de acionamento** salvos no navegador em que ele foi gerado. Gere o arquivo no mesmo navegador em que você registra os acionamentos.
- Precisa de internet para carregar gráficos e fontes.

## Painel Leste - Público Municipal

Abre vazio. Clique em **📂 Abrir pasta** e escolha a pasta com os arquivos (CSV, Excel ou ZIP com os meses passados; subpastas também são lidas):

- **Base Cadastral** (Excel com `NUM_LIGACAO`, `CIDADE`, `FATURAO`, `UTILIZACAO`): define as matrículas; a utilização vira o filtro **Utilização**. Arquivos com "Lest" no nome são ignorados.
- **Fatura de ciclo** (por mês, soltos ou em ZIP): faturamento = soma de *Valor Parcela* no mês do ciclo do nome do arquivo (`MM-AAAA`; sem mês no nome, vale a *Referência de Leitura*). Arquivos do **grupo 76** / **(ciclo 76)** são somados aos demais.
- **Acomp. de Arrecadação R1 e R4** (soltos ou em ZIP): arrecadação = soma de *Valor Pago* pelo mês do arquivo (nome do mês, `R4-1` = janeiro … `R4-11` = novembro; sem número = mês vigente). R1 e R4 são somados. Pagamento com vencimento em mês anterior conta como **recuperado**; os demais, **vigente**.
- **Saldo de contas – Vencido** (Excel): débito em aberto (`Saldo_total`), juros e multa.

Cada subpasta conta como um grupo (ex.: `Fatura de ciclo (65)`, `(401 a 421)`, `(501 a 520)`) e os grupos são somados. Se o mesmo arquivo aparecer duas vezes na mesma pasta (solto e dentro do ZIP), vale o mais recente.

No Chrome/Edge o painel **lembra a pasta** escolhida: nas próximas visitas abre sozinho com a última leitura e só relê os arquivos quando algo mudou (ao pedir acesso, escolha *Permitir em todas as visitas*). A leitura fica gravada no navegador e na própria pasta, em `painel_municipal_dados.json` — esse arquivo tem dados de clientes: não suba para o GitHub. O resumo **ver detalhes** mostra cada arquivo lido, o tipo, o mês e o que foi ignorado.

O painel mostra: meta prevista do mês (média ponderada da arrecadação dos 3 últimos meses fechados) x arrecadado; entradas do dia por agrupamento; cartões por cidade com a abertura por secretaria (Δ faturado – arrecadado, % pago, mês a mês); prioridade de cobrança; listas e Excel. **💾 Salvar HTML com estes dados** gera o retrato para enviar internamente (contém dados de clientes: não suba para o GitHub).

## Navegadores compatíveis

| Navegador | Conectar pasta | Observação |
|---|---|---|
| Google Chrome 86+ / Microsoft Edge 86+ (computador) | Sim, com o seletor de pasta e lembrando a última pasta | Recomendado |
| Firefox, Safari, Opera e outros | Sim, pelo modo alternativo (seleção de pasta do sistema) | Não lembra a pasta; escolha de novo a cada abertura |
| Celular / tablet | Use **Abrir planilha** | A visualização é adaptada à tela |

É preciso internet para carregar as bibliotecas (Chart.js, SheetJS, jsPDF) e as fontes.

## Painel Leste — Acionamento GC 10K

A partir da versão 2.0.0 o painel Leste é o **painel de acionamento** da base GC 10K (Garantia de Receita). O painel anterior (Top GC 15K, até a versão 1.5.1) continua no histórico do repositório.

### O que mostra

- **Indicadores:** arrecadação x faturamento acumulado do ano; faturado, arrecadado, saldo de conta e vencidas em aberto do mês (cada cartão abre a lista de matrículas).
- **Quem acionar:** uma caixa por macro cluster e responsável, com as matrículas por ação. Passe o mouse para ver o critério; clique para ver a lista. As caixinhas de seleção escolhem quais ações vão para a **Mensagem** e para o **Excel**, que levam só as matrículas **pendentes** (ainda não acionadas). Os status no rodapé da caixa abrem a lista das matrículas.
- **Mensagem de acionamento:** texto pronto para e-mail/Teams com saldo de conta e saldo vencido (estimado) de cada matrícula, e o botão **Confirmar acionamento**, que marca as matrículas como *Acionado* com a data do dia.
- **Consolidado de acionamentos:** data do acionamento, canal, retorno, previsão de pagamento e dias sem retorno. O botão **Pendentes** lista as matrículas a acionar que ainda não foram acionadas. Quando a planilha traz um pagamento na data do acionamento ou depois, o painel mostra **Pagamento identificado** e oferece registrar como *Regularizado*.
- **Projeção de arrecadação:** por macro cluster, a média dos 3 meses anteriores (pagantes, faturado, % arrecadado e arrecadação) projeta o mês vigente; mostra quanto já entrou e quanto falta.
- **Gráficos:** faturamento x arrecadação mensal (com a variação Δ) e Pareto por macro cluster.
- **Top arrecadação:** ranking pela arrecadação acumulada do ano (Top 20, Top 50 ou todas).
- **Filtros:** macro cluster, responsável, **mês** (ano acumulado ou um mês) e busca por matrícula ou cliente. O mês muda faturamento, arrecadação e o Top arrecadação; saldos e ações são sempre a posição atual.

### Ações (nomes do painel × planilha)

| Painel | Na planilha (coluna `Ação`) | Critério (média de dias entre pagamento e vencimento) |
|---|---|---|
| Cobrança direta | Acionamento cliente | mais de 30 dias — sem saldo vencido passa para Monitoramento |
| Análise interna | Acionamento interno | 16 a 30 dias |
| Oportunidade de incremento | Oportunidade de incremento (antes: Verificar pagamento) | nenhum pagamento no histórico |
| Monitoramento | Radar | 1 a 15 dias |
| Adimplente | Sem Ação | em dia ou antecipado |

Se a coluna `Ação` vier vazia, com erro ou com outro nome, o painel define a ação pelo `Status Arrecadação` e avisa no quadro de critérios. **Saldo vencido** vem da aba **`Saldo_Vencido`** (colunas `NUM_LIGACAO` e `Saldo_total`); sem essa aba, o painel estima: saldo de conta − saldo parcelado − fatura com vencimento futuro.

Responsáveis: os da coluna `Responsavel` da planilha; matrículas que vêm sem responsável ficam com **Camila** (definido no painel).

### Planilha esperada

```
Minha pasta/
└── 26.11.25 - Base GC 10k Garantia de Receita30-11.xlsx   ← base (obrigatória)
```

- Formato **.xlsx**. Se houver várias planilhas, o painel prefere nomes com `10k`, depois `Garantia`, `GC` e `Leste`, e em seguida a mais recente; usa a primeira que tiver a aba **`base_GC_10k`**.
- Aba **`base_GC_10k`**: cabeçalho na linha 2, com `NUM_LIGACAO` na célula A2 e as colunas na posição da base atual (faturamento jan–dez nas colunas S–AD, arrecadação jan–dez em AF–AQ, `NFC`…`Saldo de Conta` em AS–AX, `Faturamento`/`Arrecadação` do mês, `Status Arrecadação`, `Próx. Vencimento`, `Situação Próx. Venc.`, `Ação`, `Responsavel` e `Observação` em AY–BH). O mês de referência é o último mês com valor.
- Aba **`Saldo_Vencido`** (opcional): saldo vencido por matrícula; vazio = sem vencido.
- Aba **`Arr_Vigente`** (opcional): data e valor do último pagamento de cada matrícula, usados no detalhe e no **Pagamento identificado**.

**Pasta base com arquivos brutos (a partir da 2.16.0).** A pasta conectada pode ser a pasta base completa (subpastas incluídas). A planilha GC 10k continua definindo as matrículas, o responsável, o macro cluster e a ação; os arquivos brutos, quando existem, substituem os números dessas matrículas:

```
Base Painel Interior - Leste/
├── Arrecadação/
│   ├── Acomp. de Arrecadação R1.csv          ← mês vigente (substituído todo dia)
│   ├── Acomp. de Arrecadação R4.csv          ← mês vigente
│   └── Acomp. de Arrecadação R1 2026.zip …   ← meses passados (R1-1 = janeiro …); ZIPs de outro ano são ignorados
├── Faturamento/
│   └── Fatura de ciclo (65)/, (401 a 421)/, (501 a 520)/   ← CSV do mês e ZIPs dos meses passados (coluna Valor Parcela, mês pela Referência de Leitura; as pastas são somadas)
├── Top GC10k Leste/
│   ├── 26.11.25 - Base_GC_10k (Garantia de Receita).xlsx   ← base (obrigatória)
│   └── tratativas_clientes (dd-mm).json                    ← tratativas (opcional)
└── Saldo de contas - Vencido.xlsx           ← saldo vencido (coluna de saldo)
```

- **Arrecadação** e **faturamento** do ano vêm dos arquivos; meses sem arquivo ficam com o número da planilha. O último pagamento do mês vigente (data e valor) também vem da arrecadação.
- Se a mesma matrícula aparece em mais de um arquivo de faturamento do mesmo mês, vale o arquivo mais recente (o painel avisa quanto descartou).
- **Saldo vencido** vem do arquivo de saldo de contas, no lugar da aba `Saldo_Vencido`.
- **Tratativas:** do JSON mais recente com `tratativ` no nome. A matrícula da base que tem tratativa, pagou no mês vigente e ainda não tem acionamento é registrada como acionada (canal Tratativa), e o pagamento entra na meta recuperável.
- A linha de status mostra de onde vieram os números; passe o mouse para ver os arquivos usados.

### Registros de acionamento

Um acionamento registrado por engano é apagado com **Desfazer acionamento** (no detalhe da matrícula ou na lista de Acionado da caixa); a matrícula volta para Pendente.

Os registros (status, datas, retorno, previsão) ficam **salvos neste navegador** (`localStorage`, chave `acionGC10k`) e, com a pasta conectada no Chrome/Edge, também no arquivo **`painel_leste_gc10k_dados.json`** dentro da pasta, junto com a última leitura da planilha. Quem abrir a mesma pasta (por exemplo, a pasta do SharePoint sincronizada) vê os mesmos dados e acionamentos; os acionamentos do arquivo e do navegador são juntados, matrícula por matrícula, valendo o registro mais recente. Nada vai para o repositório. Para levar o histórico, use o botão **Excel** do Consolidado. O retorno dos responsáveis entra pelo botão **Importar retorno (Excel)**, usando o mesmo arquivo baixado no painel.

## Estrutura esperada da pasta de dados — Interior

```
Minha pasta/
├── Top_Gc_produção.xlsx       ← base (obrigatória)
├── ajustes.xlsx               ← ajustes manuais de prioridade (opcional, mesmo formato do Leste)
└── (subpastas e outros arquivos são permitidos)
```

- Formato **.xlsx** ou **.xls**. Se houver várias planilhas, o painel prefere nomes com `Top GC`, depois `GC`/`TOP`, depois `produção`/`interior`/`lagos`, e em seguida a mais recente.
- Aba principal: a primeira cujo cabeçalho (nas 15 primeiras linhas) tenha `MATRICULA` e uma coluna de saldo (`TOTAL VENCIDO`, `SALDO VENCIDO` ou `SALDO TOTAL`) — na base atual, a aba **Top GC**.
- **Colunas obrigatórias:** `MATRICULA`, `CIDADE`, `CLASSIFICAÇÃO`, a coluna de saldo, `FAT. REF.01…FAT. REF.12` e `Arrec Ref.01…Arrec Ref.12`.
- **Colunas opcionais:** `CLIENTE`, `UTILIZAÇÃO`, `CATEGORIA`, `SUB-CATEGORIA`, `QTD ECONOMIA`, `SIT_LIGAÇÃO`, `CARTEIRA`, `MACROCLUSTER.CURVA CLIENTE`, `MACROCLUSTER.MACRO CLUSTER`, `DATA LEITURA`, `NFC`, `NFA`, `PARC`, `SALDO PARC`, `VENCIMENTO`, `MÉDIA DIAS PAGAMENTO`, `STATUS`, `AÇÃO`.
- **Meta recuperável no mês** (Interior): automática. Toda matrícula com saldo vencido no mês entra na meta (inclusive as que vencerem depois); a barra mostra quanto delas já foi recuperado (arrecadado no mês depois de entrar), o % e quanto falta (saldo vencido de hoje).
- **Filtro de Mês** (só no Interior): escolha um ou mais meses; faturamento, arrecadação, % arrecadado, gráficos e prioridade passam a usar só esses meses. Os saldos (conta, parcelado, vencido, a vencer) são a posição atual e não mudam.
- **Abas complementares** (opcionais, no mesmo arquivo): `Base Fat2` (bairro e faturas a vencer), `Base Arrecadação` (dia médio de pagamento e pagamentos) e `Base Saldo` (saldo total).

## Regras de cálculo

- Leste: seção **Painel Leste — Acionamento GC 10K** acima. (`docs/CALCULOS.md` e `docs/CONSTRUCAO.md` descrevem o painel Top GC 15K, até a versão 1.5.1.)
- Interior: [docs/CALCULOS-TOP100.md](docs/CALCULOS-TOP100.md).

## Estrutura do repositório

```
index.html               introdução (escolha do painel)
leste/index.html         painel Leste (Acionamento GC 10K)
leste/css/style.css      estilo
leste/js/app.js          cálculos, interface, leitura da planilha, exportações
top100/index.html        painel Interior
top100/css, top100/js    estilo, cálculos (calculos.js) e interface (app.js)
img/                     logo, ícones e fundo da introdução
docs/                    documentação
```

## Privacidade

- Nenhum dado de clientes fica no repositório. O `.gitignore` bloqueia planilhas (`*.xlsx`, `*.xls`, `*.csv`) e pastas de dados.
- Interior usa `localStorage` só para a **meta recuperável do mês** (`topgc_interior_meta_reg`: matrículas que entraram na meta em cada mês, com a data e os valores de entrada; guarda o mês atual e os dois anteriores); nada sai do navegador. O painel Leste usa `localStorage` para os registros de acionamento (matrícula, status, datas e textos digitados) e o IndexedDB `gc10k_leste` para a referência da pasta e a última leitura da planilha (`pasta`, `ultimo`, com dados de clientes); **Esquecer pasta** apaga as duas. No Interior, o IndexedDB guarda só a referência da pasta (`topgc_interior` / `pasta`). Cópias de base salvas por versões antigas (`dados_v2`, `dados_int2`) são apagadas ao abrir.
- Bibliotecas carregadas do cdnjs com versão fixa e verificação de integridade (SRI).
