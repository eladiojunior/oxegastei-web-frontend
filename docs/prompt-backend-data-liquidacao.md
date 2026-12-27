# Data efetiva de pagamento e recebimento

No repositório `oxegastei-backend`, implemente a data efetiva de liquidação de despesas e receitas mensais. Preserve as alterações locais. Consulte `docs/api.md`, os modelos de liquidação, os serviços que chamam `EstornoService`, as entidades mensais, o mapeamento e o histórico de estornos. Siga os padrões do projeto. Não altere o frontend.

## Experiência

Uma despesa vence em 01/08/2026. O usuário pagou em 15/08/2026 e registrou o pagamento em 18/08/2026. As três informações devem coexistir. O frontend vai sugerir o vencimento ou a data prevista de recebimento em um campo editável. A mesma operação atende ao cadastro já liquidado e à primeira parcela.

## Contrato

Acrescente o campo opcional `dataLiquidacao` aos corpos JSON de ambas as rotas existentes, sem criar novos endpoints.

- `POST /api/v1/despesas/mensais/{id}/liquidar` recebe, por exemplo, `{"idFormaLancamento":"<id>","valorDesconto":0,"valorMultaJuros":5,"dataLiquidacao":"2026-08-15"}`. Preserve o campo opcional de vínculo.
- `POST /api/v1/receitas/mensais/{id}/liquidar` recebe, por exemplo, `{"idFormaLancamento":"<id>","valorTotal":150.00,"dataLiquidacao":"2026-08-15"}`.

Use uma data civil ISO `yyyy-MM-dd`, sem hora e sem conversão de fuso. Valide estritamente o formato e o calendário. Para dados inválidos, use o padrão de erros de validação do projeto e não altere o lançamento. Permita antecipação e atraso, inclusive em outro mês. Preserve eventuais regras de negócio já existentes e documente-as. Se o campo estiver ausente ou nulo, use a data do registro no fuso configurado em `GASTEI_PROCESSAMENTO_FUSO` para manter compatibilidade com clientes antigos.

## Persistência e leitura

- Grave a data efetiva separadamente na mesma atualização atômica da liquidação. Mantenha `dataHoraLiquidacaoDespesa` e `dataHoraLiquidacaoReceita` como instantes reais do registro. Preserve vencimento, recebimento previsto, mês de referência, valores, validações, controle de concorrência, propriedade pelo JWT e encerramento de notificações.
- Retorne `dataLiquidacao` no formato ISO nas listagens e consultas individuais de despesas e receitas mensais. Para pendentes retorne nulo. Para liquidações legadas sem data explícita, derive a data do instante original no fuso da aplicação quando disponível. Sem informação, retorne nulo.
- Ao estornar, copie a data efetiva para o histórico e limpe o campo corrente na mesma operação. Inclua `dataLiquidacao` nas duas respostas de `historico-estornos`, mantendo os timestamps existentes. Uma nova liquidação deve poder ter outra data, preservando os registros anteriores.

## Verificação e entrega

Cubra despesas e receitas com testes de antecipação, atraso, mudança de mês, campo omitido, datas inválidas, registro próximo da meia-noite, leitura de documentos antigos, estorno seguido de nova liquidação e isolamento entre usuários. Confira que uma despesa vencida em agosto e paga em setembro continua na listagem de agosto com a data de pagamento de setembro.

Atualize `docs/api.md` e o OpenAPI. Execute os testes pertinentes. Informe os campos finais, exemplos de requisição e resposta, códigos de validação, comportamento de datas futuras e resultados dos testes para integração do frontend.
