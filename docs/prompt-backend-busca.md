# Prompt para o agente do backend — Busca rápida do Oxe, Gastei!

Trabalhe no repositório `oxegastei-backend`. Implemente uma consulta autenticada que permita encontrar receitas e despesas mensais de vários meses e consultar os totais do filtro. Preserve as alterações locais e os endpoints atuais. Leia `docs/api.md`, as regras de propriedade, as entidades mensais e a implementação das listagens antes de editar. Siga os padrões de Quarkus, MongoDB, JWT, validação, testes e envelope da API.

## Experiência a atender

- Encontrar a última conta de internet mesmo sem lembrar o mês.
- Conferir quanto foi pago em despesas de alimentação em um período.
- Localizar uma compra pelo valor de uma parcela ou listar as despesas vencidas.
- Abrir o registro na tela correta. O frontend precisa de tipo, ID e data de referência para isso.

## Contrato proposto

Implemente `POST /api/v1/busca/lancamentos` como consulta sem efeitos colaterais. Use POST para manter termos e valores financeiros fora da URL e dos logs de acesso comuns. Não registre o corpo da pesquisa. Exija o grupo `usuario` e obtenha o proprietário exclusivamente do subject do JWT. Aplique essa restrição em todas as coleções, relações, contagens e somas.

Exemplo de corpo JSON

```json
{
  "termo": "mercado",
  "tipo": "DESPESA",
  "situacao": "LIQUIDADO",
  "dataInicial": "2026-12-01",
  "dataFinal": "2026-12-31",
  "pagina": 0,
  "limite": 20
}
```

Todos os campos são opcionais individualmente. Combine filtros com E.

- `termo` de 2 a 100 caracteres após remover espaços externos. Compare como texto literal parcial, sem distinguir maiúsculas ou acentos. Procure na descrição do lançamento OU no nome da natureza vinculada. Por exemplo, “farmacia” deve localizar “Farmácia”. Não interprete o termo como expressão regular. Preserve registros com natureza ausente ou inativa quando a descrição corresponder.
- `tipo` aceita `DESPESA` ou `RECEITA`. Omitido, busque em ambos.
- `situacao` aceita `PENDENTE`, `LIQUIDADO` ou `VENCIDO`. Pendente inclui todos os não liquidados. Vencido restringe a despesas não liquidadas com vencimento anterior ao dia atual no fuso de negócio do sistema. Hoje não conta como vencido. Recuse a combinação de receita e vencido.
- `dataInicial` e `dataFinal` em `yyyy-MM-dd`, inclusivas. Use a data de vencimento da despesa ou a data prevista de recebimento da receita, inclusive quando já liquidadas. Cubra todo o último dia. Aceite limites independentes. Sem datas, consulte todo o histórico registrado, inclusive meses futuros.
- `valor` é um número decimal positivo com até duas casas. Compare exatamente com o valor lançado na linha mensal. Em compras parceladas é o valor da parcela. Use BigDecimal.
- `pagina` começa em 0, `limite` padrão 20, entre 1 e 100. Valide o deslocamento contra overflow. Exija pelo menos um critério além da paginação. Rejeite filtros inválidos com HTTP 400 e o catálogo de mensagens do projeto.

Considere apenas registros mensais existentes, seguindo as exclusões das listagens atuais. Não acrescente modelos fixos, projeções do dashboard ou eventos de estorno como linhas extras. Uma parcela mensal corresponde a um resultado.

## Resposta

Use o envelope padrão. Exemplo ilustrativo com um pagamento que teve desconto

```json
{
  "data": {
    "pagina": 0,
    "limite": 20,
    "temProximaPagina": false,
    "totalRegistros": 1,
    "totais": {
      "despesasLancadas": 152.90,
      "despesasPagas": 150.00,
      "receitasLancadas": 0,
      "receitasRecebidas": 0
    },
    "lancamentos": [
      {
        "idLancamento": "65f0c0a1b2c3d4e5f6a7b8d0",
        "tipo": "DESPESA",
        "descricao": "Mercado do bairro",
        "nomeNatureza": "Alimentação",
        "dataReferencia": "2026-12-18",
        "valor": 152.90,
        "liquidado": true,
        "valorLiquidado": 150.00,
        "vencido": false
      }
    ]
  },
  "mensagens": []
}
```

- Ordene as duas coleções em conjunto por data de referência decrescente, depois por tipo e ID em ordem estável. Aplique a paginação após combinar os resultados. Não pule registros entre páginas.
- Calcule contagem e totais sobre todo o conjunto filtrado antes da paginação. Separe valores lançados dos efetivamente liquidados, incluindo descontos e juros já refletidos no valor de liquidação. Para registros antigos liquidados sem valor de liquidação, use o valor lançado. Preserve valores zero. Para pendentes, devolva `valorLiquidado: null`. O campo `vencido` segue a regra de despesas acima.
- Retorne HTTP 200 com lista vazia e totais zerados quando não houver correspondências. Uma página fora do intervalo mantém os totais do filtro e retorna lista vazia. Não exponha documentos completos, identificadores de proprietários ou dados bancários.

## Implementação e aceite

Faça filtragem, agregação e paginação no MongoDB sem carregar todo o histórico em memória ou executar consultas por item. Avalie os índices de proprietário e data das duas coleções. Documente como garantir a busca sem acentos para registros antigos e novos, inclusive se for necessário preencher campos normalizados. Evite dependência de Atlas Search ou serviço externo.

Teste isolamento entre usuários inclusive nos totais, autenticação, acentos, caracteres literais, natureza inativa, datas de virada de mês e ano, hoje e ontem, parcelas, descontos, juros, estorno, valores decimais, filtros combinados, ausência de resultados e paginação mista com datas iguais. Inclua pelo menos 21 registros com limite 20 para detectar saltos ou duplicações.

Atualize `docs/api.md` e o OpenAPI gerado. Ao finalizar, entregue o contrato efetivo com exemplos de consulta e resposta, eventuais diferenças em relação à proposta, índices ou migrações, comandos de teste e resultados. Não altere o frontend nem publique a aplicação.
