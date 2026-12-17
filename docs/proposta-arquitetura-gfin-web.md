# Oxe, Gastei! — proposta inicial de stack e arquitetura

Domínio do produto: `oxegastei.com.br`.

**Status:** proposta inicial para orientar o frontend; confirmar durante a implementação com o backend e testes em dispositivos reais.  
**Atualizado em:** 2026-12-04

## Objetivo

Criar uma aplicação web responsiva para gerenciamento financeiro pessoal, com experiência prioritariamente móvel, acessível e instalável na tela inicial como um app. O frontend consumirá a API REST do projeto `gfin-backend` (Quarkus). A aplicação C# legada em `docs/legado_web_csharp_adonet/gfin.web` serve como referência de funcionalidades e regras visíveis, não como contrato técnico.

## Stack recomendada

| Área | Escolha proposta | Motivo |
|---|---|---|
| UI | React + TypeScript | Ecossistema maduro, componentes reutilizáveis e tipagem para reduzir erros na integração com contratos JSON. |
| Build e desenvolvimento | Vite | Inicialização rápida e build estático simples para hospedar o frontend separadamente do Quarkus. |
| Navegação | React Router | Rotas explícitas para autenticação e áreas financeiras, com carregamento protegido por sessão. |
| Estilo e componentes | CSS Modules ou CSS com tokens e componentes próprios | Controle de responsividade e acessibilidade sem impor um design system pesado. Selecionar uma biblioteca de componentes somente após avaliar teclado, leitores de tela e uso em telas pequenas. |
| Formulários | React Hook Form + Zod | Validação declarativa no cliente, mensagens consistentes e menor renderização em formulários extensos. A API continua sendo a autoridade das regras de negócio. |
| API | `fetch` encapsulado em módulo TypeScript | Poucas dependências, controle explícito de Bearer token, erros e cancelamento de requisições. Gerar tipos a partir do OpenAPI quando o contrato estiver estável. |
| PWA | Web App Manifest + Service Worker via `vite-plugin-pwa` | Permite instalação em navegadores compatíveis e cache controlado dos recursos estáticos. |
| Gráficos | Recharts (opcional) | Gráficos React; só incluir quando os painéis e dados agregados forem definidos. Sempre oferecer resumo textual/tabela equivalente. |
| Qualidade | ESLint + Prettier; testes de unidade e interface a definir | Consistência e manutenção. Estratégia de testes será detalhada antes de implementar os fluxos principais. |

A escolha de React/Vite é uma recomendação inicial, não uma exigência do backend: a API HTTP/JSON pode ser consumida por qualquer frontend moderno. Evitar SSR no MVP se a área autenticada não exigir indexação pública; uma landing page pública pode ser avaliada separadamente.

## PWA e experiência móvel

- Layout mobile-first, sem largura mínima fixa, com navegação e formulários adequados a toque e teclado virtual. Considerar áreas seguras, orientação, zoom e alvos de toque confortáveis.
- Manifesto com nome Oxe, Gastei!, ícones nos tamanhos exigidos, `display: standalone`, cores de tema e `start_url` apropriados. A instalação depende do navegador e do sistema; no iOS, o usuário normalmente adiciona pelo menu de compartilhamento do Safari e o fluxo difere do Android.
- HTTPS é requisito de produção para service workers e instalação confiável.
- No primeiro ciclo, manter offline apenas o shell estático. Não armazenar respostas financeiras ou tokens em Cache Storage/IndexedDB nem prometer gravação offline até existir política explícita de privacidade, expiração, sincronização, conflitos e logout seguro.
- O service worker deve atualizar recursos de forma previsível e permitir que o usuário recarregue para aplicar uma versão nova. Não interceptar chamadas autenticadas para servir respostas financeiras antigas.

## Acessibilidade e usabilidade

Adotar WCAG 2.2 nível AA como meta de produto e validar fluxos com teclado e leitor de tela. Usar HTML semântico, rótulos visíveis, foco evidente, ordem de tabulação lógica, contraste adequado, mensagens de erro associadas aos campos e anúncios acessíveis para estados de carregamento/sucesso. Não comunicar situação financeira só por cor. Respeitar preferência por movimento reduzido e zoom do navegador. Em telas pequenas, preferir listas/cartões com hierarquia legível; tabelas largas devem ter alternativa responsiva sem exigir rolagem horizontal da página inteira.

## Integração confirmada com o backend

A inspeção dos arquivos de `gfin-backend/docs/api.md`, resources e `application.yml` aponta para prefixo `/api/v1`, JSON e autenticação JWT Bearer. A URL Swagger indicada pelo usuário é `http://localhost:8080/q/swagger-ui/`; esta documentação local não conseguiu confirmar a disponibilidade do serviço durante esta análise, então os detalhes abaixo vêm do contrato versionado no repositório e devem ser conferidos no Swagger ativo antes de codificar cada fluxo.

- Login público: `POST /api/v1/auth/login`, enviando `emailUsuario` e `senhaUsuario`; a resposta inclui `accessToken`, `tokenType`, `expiresIn`, `nomeUsuario` e `emailUsuario`.
- Cadastro público: `POST /api/v1/usuarios`. Operações protegidas exigem `Authorization: Bearer <accessToken>` e o grupo JWT `usuario`.
- Recursos descritos no contrato incluem usuários, natureza de conta, correntistas, contas correntes, cartões, formas de lançamento, despesas fixas/mensais, receitas fixas/mensais e liquidação/estorno.
- Listagens mensais usam `mes` e `ano`. Datas mensais seguem `yyyy-MM-dd`; validade do cartão segue `MM/yyyy`. A API tem algumas particularidades: criação e exclusão podem retornar 200; erros de regra retornam 400; PUT pode aplicar atualização parcial; despesas mensais podem retornar lista na criação.
- O backend usa o subject JWT como proprietário dos dados e filtra as operações autenticadas por usuário. O frontend nunca deve decidir autorização usando apenas estado da interface.
- A origem da API deve ser configuração por ambiente. Em desenvolvimento, configurar CORS no backend para a origem do Vite; em produção, servir por HTTPS e restringir origens permitidas. Não colocar segredos no bundle frontend.

### Primeiro acesso e login no frontend

O frontend implementa os fluxos abaixo usando o contrato Quarkus. Em desenvolvimento, o Vite encaminha `/api/*` para `http://localhost:8080`, evitando depender de CORS local. Inicie também o backend para usar cadastro, ativação e login.

1. **Cadastro:** `POST /api/v1/usuarios` com `nomeUsuario`, `emailUsuario` e `senhaUsuario`. O backend cria a conta pendente e envia código de seis dígitos. A senha deve ter de 8 a 15 caracteres, incluindo letra maiúscula, minúscula, número e símbolo.
2. **Ativação:** `PUT /api/v1/usuarios/ativar` com `emailUsuario` e `codigoToken`. O código expira em 10 minutos e é de uso único. Após ativar, a pessoa retorna ao login.
3. **Login com senha:** `POST /api/v1/auth/login` com `emailUsuario` e `senhaUsuario`.
4. **Login com código:** `POST /api/v1/auth/codigo` com `emailUsuario`, seguido de `POST /api/v1/auth/login` com `emailUsuario` e `codigoToken`. O backend usa uma resposta genérica ao solicitar código para evitar revelar se um e-mail existe.

O token fica apenas em memória enquanto a aplicação está aberta e é descartado ao sair/recarregar. A opção “Manter meu e-mail” não persiste senha nem token. O painel inicial que aparece após autenticar ainda usa conteúdo demonstrativo; seus dados não vêm da API.

As respostas do backend usam o envelope `{ data, mensagens }`. O cliente de autenticação extrai `data` em respostas bem-sucedidas e, em erros, mostra o texto de `mensagens[].mensagem` (priorizando itens com `tipo: "ERRO"`). O cliente ainda aceita `message` ou texto simples para compatibilidade com endpoints que não tenham migrado para o envelope.

### Sessão e segurança no cliente

O contrato atual entrega JWT ao frontend. A estratégia de persistência do token é decisão de segurança pendente: preferir sessão em memória quando viável; se for necessário persistir entre aberturas, avaliar com o backend um padrão BFF/cookie `HttpOnly`, `Secure`, `SameSite`. `localStorage` é acessível a scripts da página e aumenta o impacto de XSS; não adotá-lo sem decisão explícita. Tratar 401 limpando a sessão e redirecionando ao login, não repetir indefinidamente chamadas com token expirado. Não registrar token, senha nem payload financeiro em logs.

## Referência funcional legada

A aplicação C# em `docs/legado_web_csharp_adonet/gfin.web` evidencia módulos de receitas e despesas fixas/mensais, contas, cartão de crédito, cheques/boletos, correntista, natureza da conta, contas a pagar e compartilhar controle financeiro, além de cadastro/login e recuperação de senha. O backend Quarkus atual expõe um subconjunto diferente: por exemplo, o contrato consultado não lista cheque, boleto, compartilhamento nem recuperação de senha. Fazer inventário de paridade funcional antes de definir o escopo do MVP; não assumir que recursos da aplicação antiga já existem na API.

## Arquitetura lógica sugerida

```text
Navegador / PWA
  ├─ páginas e componentes acessíveis (React)
  ├─ casos de uso e estado de tela
  ├─ cliente HTTP (JSON + Bearer; baseURL por ambiente)
  └─ manifest + service worker (shell estático)
             │ HTTPS / REST
             ▼
       API Quarkus /api/v1
       autenticação JWT e autorização por usuário
             │
             ▼
       persistência e regras de negócio do backend
```

Organizar o frontend por funcionalidades (autenticacao, painel, receitas, despesas, contas, cartões, configurações) e manter componentes compartilhados em uma camada comum. Tipos de transporte da API não devem ser confundidos com estado e apresentação da interface. Não duplicar cálculos/regra financeira como autoridade no navegador.

## Próximas decisões

1. Validar o contrato efetivo no Swagger ativo e gerar/guardar um snapshot OpenAPI versionado para tipagem e rastreabilidade.
2. Mapear rotas/DTOs do backend contra fluxos da aplicação legada e fechar o MVP e lacunas de API.
3. Definir hospedagem, domínios, CORS e estratégia final de sessão/token junto da configuração de produção.
4. Especificar identidade visual e protótipo mobile dos fluxos prioritários (login, visão mensal, registrar e liquidar lançamento).
5. Definir política de suporte a navegadores e dispositivos e critérios de validação WCAG 2.2 AA.

## Referências locais

- Legado: `docs/legado_web_csharp_adonet/gfin.web`
- Backend: `../gfin-backend/docs/api.md`, `../gfin-backend/docs/arquitetura-operacao.md` e `../gfin-backend/src/main/java/br/com/devd2/resource/`
- Swagger de desenvolvimento: `http://localhost:8080/q/swagger-ui/`
