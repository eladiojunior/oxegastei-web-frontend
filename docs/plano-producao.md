# Primeira publicação do Oxe, Gastei!

Proposta para tráfego inicial baixo, com uma instância Linux, dois repositórios GitHub e MongoDB gerenciado. A instância é um ponto único de falha. Uma atualização pode causar uma breve indisponibilidade. O responsável pelo produto precisa manter o sistema operacional e o Docker atualizados.

## Custo mensal estimado em dólares

| Serviço | Escolha | Estimativa |
| --- | --- | ---: |
| [AWS Lightsail](https://aws.amazon.com/lightsail/pricing/) | Linux com IPv4, 2 GB RAM, 2 vCPUs e SSD de 60 GB | US$ 12 |
| [Atlas Flex](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/) | MongoDB 8+, 5 GB, faixa inicial até 100 operações/s | US$ 8 a 30 por 30 dias |
| [Amazon SES](https://aws.amazon.com/ses/pricing/) | 1.000 envios transacionais, sem opcionais | US$ 0,10 pelo envio |
| Domínio e HTTPS | DNS atual e certificados automáticos do Caddy | Sem custo adicional previsto, fora renovação |

Com mil mensagens e banco na faixa inicial, reserve US$ 20,10 no mês de referência. Não inclui câmbio, impostos, tráfego excedente, dados das mensagens, cópias externas ou consumo pago do GitHub. Configure alertas de gasto na AWS, no Atlas e no GitHub. Alertas não interrompem a cobrança.

Para validar com dados fictícios, o [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) reduz a estimativa a US$ 12,10. Não conte com backup automático nesse plano. Antes de aceitar dados reais, prefira o Flex e teste a restauração. Ele guarda [oito snapshots diários](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/), sem recuperação contínua. É possível perder até cerca de um dia de movimentações. Mantenha também cópias criptografadas fora do cluster, com retenção definida e restauração ensaiada.

## Comparação com Azure e Google Cloud

Referência de 730 horas para VMs, Linux sob demanda, cerca de 2 GB de RAM, IPv4 público estático em uso, disco de 60 a 64 GB, um único servidor e builds no GitHub. Para manter o mesmo orçamento do banco, usamos US$ 8 por 30 dias como aproximação mensal. Todas as linhas incluem esses US$ 8 e US$ 0,10 por mil e-mails no SES. Os planos têm CPU compartilhada ou com créditos, com capacidades sustentadas diferentes. São alternativas para testar sob a mesma carga, sem garantia de desempenho equivalente.

| Região e máquina | VM | Disco | IPv4 | Total aproximado |
|---|---:|---:|---:|---:|
| AWS São Paulo, Lightsail 2 GB | 12,00 | 60 GB inclusos | incluso | US$ 20,10 |
| Google São Paulo, e2-small | 19,41 | 9,00 | 3,65 | US$ 40,16 |
| Azure Brazil South, B1ms com Atlas em outra nuvem | 24,53 | 8,96 | 3,65 | US$ 45,24 |
| Azure East US 2, B1ms com Atlas na Azure | 15,18 | 4,80 | 3,65 | US$ 31,73 |

Custos em USD, sem créditos promocionais, reservas ou Spot. Se a faixa do Flex subir de US$ 8 para US$ 30, some US$ 22 a cada cenário. Não estão incluídos operações de disco cobradas à parte, snapshots da VM, observabilidade paga ou tráfego variável. Em São Paulo, a franquia de transferência do Lightsail é metade do valor geral anunciado, ou 1,5 TB para esse pacote. Na Azure e no Google, simule a saída para os usuários e para o Atlas com a topologia escolhida. A comunicação com um endereço público pode ser tarifada mesmo na mesma cidade.

### Diferenças de implantação

- **AWS** — Use IPv4 estático associado, firewall do Lightsail e [Atlas em sa-east-1](https://www.mongodb.com/docs/atlas/reference/amazon-aws/). O pacote já reúne disco, IP e franquia de tráfego. Confirme o preço regional antes de contratar.
- **Google** — Use Compute Engine em `southamerica-east1`, [Atlas na mesma região](https://www.mongodb.com/docs/atlas/reference/google-gcp/), endereço externo regional reservado, regras de firewall da VPC e disco `pd-balanced` de 60 GB. A [e2-small](https://cloud.google.com/compute/docs/general-purpose-machines) tem 2 vCPUs compartilhadas com capacidade sustentada equivalente a 0,5 vCPU. Meça picos dos agendamentos. Os preços de VM e disco vêm da [tabela regional independente](https://gcloud-compute.com/southamerica-east1.html). Valide na [calculadora Google](https://cloud.google.com/products/calculator) e confira a [tarifa de IP](https://cloud.google.com/vpc/network-pricing). A estimativa usa US$ 0,15 por GB/mês e US$ 0,005 por hora de IP.
- **Azure** — Use VM Linux, Standard Public IP estático, NSG e SSD Standard E6 LRS de 64 GiB. A B1ms tem 1 vCPU e 2 GiB e pertence a uma geração anterior. Confirme a disponibilidade na assinatura. Se precisar de uma geração recente, a B2als_v2 com 2 vCPUs e 4 GiB custa US$ 0,0605/h em Brazil South, elevando a estimativa para US$ 64,88 com os mesmos complementos. A [matriz Atlas para Azure](https://www.mongodb.com/docs/atlas/reference/microsoft-azure/) indica somente M10+ em Brazil South. Para usar Flex, mantenha a VM no Brasil e use o Atlas da AWS ou Google em São Paulo, medindo latência e tráfego entre provedores. Outra opção é levar ambos para East US 2, avaliando transferência internacional de dados. Se a exigência for permanecer na Azure no Brasil, cote M10+ à parte.

Preços Azure consultados pela [API pública de preços](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices). Filtre por `armRegionName` igual a `brazilsouth` ou `eastus2`, tarifa Consumption sem Spot, Linux `Standard_B1ms` (US$ 0,0336/h ou US$ 0,0208/h), `E6 LRS Disk` e `Standard IPv4 Static Public IP` (US$ 0,005/h). As tarifas podem mudar.

### O que permanece igual

Em todas as opções, mantenha Docker Compose, Caddy, DNS do domínio, GitHub Actions e GHCR. Troque o registro A pelo IP da VM, ajuste a lista de acesso do Atlas e instale o agente de implantação. Não é preciso contratar um balanceador ou registro de imagens da nuvem. Para operações no provedor, use OIDC com a identidade apropriada (AWS IAM, Microsoft Entra ou Google Workload Identity Federation).

O SES pode enviar e-mails a partir da [Azure](https://learn.microsoft.com/en-us/azure/virtual-network/troubleshoot-outbound-smtp-connectivity) e do [Google Cloud](https://cloud.google.com/compute/docs/tutorials/sending-mail) via SMTP autenticado na porta 587. Isso mantém uma conta AWS para e-mail. Para centralizar na Azure, cote [Azure Communication Services Email](https://azure.microsoft.com/en-us/pricing/details/communication-services/) e valide o SMTP, a identidade do domínio e o custo por mensagem e volume. No Google, também é possível usar um provedor SMTP externo. Em uma troca de hospedagem mantendo o SES, preserve os registros de autenticação do e-mail.

Como referência, a [tabela da Microsoft para e-mail](https://learn.microsoft.com/en-us/azure/communication-services/concepts/email-pricing) indica US$ 0,00025 por mensagem e US$ 0,00012 por MB. Mil envios somando 100 MB custariam US$ 0,262. Em East US 2, isso levaria a estimativa da opção inteiramente Azure, incluindo o Atlas hospedado na Azure, a aproximadamente US$ 31,90.

## Por que manter o Quarkus em execução

O backend executa recorrências, alertas e resumos de vencimentos sem depender de tráfego. O exemplo de configuração e o application.yml usam intervalos de cinco minutos. O serviço de recorrências tem 30 minutos como fallback na anotação. O frontend consulta pendências a cada 60 segundos com a aba visível.

O Lightsail cobra pela instância provisionada, mesmo parada, até a exclusão. O SES cobra pelo uso e o Atlas Flex varia por faixa. Para adotar [Cloud Run com cobrança por requisição](https://cloud.google.com/run/docs/configuring/billing-settings/), primeiro separe os agendamentos em tarefas externas autenticadas, com controle de duplicidade e retentativas. Simule o custo da saída com IP fixo para o Atlas, da memória Java, das tarefas e dos acessos antes de migrar. O [Railway Hobby bloqueia SMTP](https://docs.railway.com/networking/outbound-networking/), o que exigiria mudar o envio de e-mail atual.

## Infraestrutura e domínio

1. Compare São Paulo e Virgínia do Norte. Confirme suporte ao plano escolhido no [Atlas](https://www.mongodb.com/docs/atlas/reference/amazon-aws/) e no [Lightsail](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-regions-and-availability-zones-in-amazon-lightsail.html). Prefira aplicação e banco na mesma região. Avalie latência no Brasil, operadores e transferências internacionais de dados conforme a LGPD.
2. Reserve um IPv4 estático e associe-o à instância. No DNS autoritativo de `oxegastei.com.br`, crie um registro A na raiz para o IP e um CNAME de `www` para `oxegastei.com.br`. Preserve MX e TXT existentes. Só publique AAAA se o IPv6 estiver configurado. Não é necessário transferir o domínio.
3. Em produção, use um Compose próprio com rede privada compartilhada, imagens já compiladas e volumes persistentes para certificados e chaves. Exponha somente 80/443 ao público. Restrinja o acesso administrativo. Os dois Compose locais publicam 8080/8081 e foram feitos para builds locais.
4. Use Caddy para HTTPS e redirecionamento de www. Encaminhe `/api/*` diretamente para `oxegastei-backend:8080`, mantendo o prefixo, e o restante para `frontend:8081`. Bloqueie `/q/*` na borda. Configure o Quarkus para confiar somente no proxy interno. Verifique HTTPS e o IP registrado no histórico de acesso. O Nginx local reescreve o protocolo para HTTP quando recebe tráfego de outro proxy, por isso é importante encaminhar a API diretamente.
5. No Atlas, libere somente o IP estático de saída e use um usuário exclusivo com acesso mínimo ao banco da aplicação. Configure TLS e as variáveis `GASTEI_MONGODB_*`. Mantenha uma réplica do backend inicialmente. Meça memória, reinícios, CPU, espaço e latência antes de aumentar o plano.
6. Gere chaves JWT próprias para produção, configure assinatura e verificação e um segredo independente para `GASTEI_AUTH_CODE_HMAC_SECRET`. Mantenha as chaves montadas somente para leitura e os segredos fora do Git, dos artefatos, dos logs e do frontend. Valide o acesso aos arquivos pelo UID 10001 do backend.

## E-mail transacional

O Quarkus Mailer já atende ativação, login por código e resumos. O SES é um serviço de envio. Uma caixa de entrada de suporte é contratada ou encaminhada separadamente.

1. Na região do SES, verifique a identidade do domínio, publique os registros DKIM fornecidos e configure DMARC com monitoramento. Se usar MAIL FROM personalizado, use um subdomínio dedicado, com o MX e SPF fornecidos pelo SES, sem substituir o MX da raiz.
2. Solicite [saída do sandbox](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html) na mesma região, descrevendo o uso transacional e o tratamento de devoluções e reclamações. No sandbox, destinatários comuns precisam estar verificados.
3. Configure o ambiente privado do backend com os valores abaixo. Use credenciais SMTP regionais do SES e confirme a conexão STARTTLS na porta 587 a partir da instância.

```dotenv
GASTEI_MAIL_HOST=email-smtp.<regiao>.amazonaws.com
GASTEI_MAIL_PORT=587
GASTEI_MAIL_USERNAME=<usuario-smtp>
GASTEI_MAIL_PASSWORD=<segredo-smtp>
GASTEI_MAIL_FROM=avisos@oxegastei.com.br
GASTEI_MAIL_START_TLS=REQUIRED
GASTEI_MAIL_MOCK=false
```

4. Monitore rejeições, reclamações e cotas. Ative a lista de supressão. Teste ativação, login, resumo e o recebimento em provedores diferentes. Confirme limites de reenvio de códigos para controlar abuso e gastos. Aceitação SMTP não garante entrega.

## Publicação pelo GitHub

- Nos dois repositórios, abra PR para `main`. Em `pull_request`, rode o CI sem segredos de produção. No frontend use Node 24, `npm ci`, `npm run build` e build Docker. No backend use Java 21, `./mvnw -B -ntp verify` com configuração de testes isolada e build Docker. O Dockerfile do backend pula os testes.
- [Proteja a main](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) contra push direto, exija CI verde e limite quem pode fazer o merge. Confira o plano GitHub para repositórios privados. Para PR de outra pessoa, configure sua revisão obrigatória via CODEOWNERS e descarte aprovações antigas após mudanças. O [autor não pode aprovar o próprio PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews). Se trabalha sozinho, use o merge manual feito por você como autorização. Se o plano não permitir impor essas regras, prefira deploy manual por `workflow_dispatch` restrito à main e ao responsável.
- Depois do merge em `main`, valide o commit integrado, publique a imagem no GitHub Container Registry com o SHA e implante pelo digest imutável. Somente o trabalho de publicação recebe permissão para gravar pacotes. A instância precisa apenas de leitura do pacote. Nunca execute código de PR com credenciais de produção.
- Use um agente de implantação restrito no servidor que busque as versões liberadas por conexão de saída. Mantenha um bloqueio compartilhado entre os dois repositórios para serializar as atualizações. Registre o par de digests anterior. Para contratos novos, publique primeiro o backend retrocompatível e depois o frontend.
- Valide internamente `/q/health/ready`, a página inicial, os arquivos estáticos e a versão publicada. Reverta ao digest anterior se a verificação falhar. Faça um ensaio de rollback antes de abrir o cadastro. Alterações no banco precisam de plano de reversão próprio.

## Antes de liberar o acesso

Teste com dados sintéticos um cadastro, recebimento do código, login, expiração de sessão, criação de despesa e receita, liquidação, estorno, notificação com o navegador fechado e posterior leitura. Reinicie a instância e confirme a recuperação dos serviços. Revise política de privacidade, termos, retenção, canal de suporte e procedimento de exclusão de conta. Ative monitoramento externo e alertas de falha das tarefas e de entrega dos e-mails.
