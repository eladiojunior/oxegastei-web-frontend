# Publicação no Lightsail

Cada repositório executa o CI em PRs para a main. O job `release` só publica
após o CI do push na main e a confirmação, pela API do GitHub, de que
`eladiojunior` realizou o merge do PR correspondente ao SHA. Use merge
ou squash pelo GitHub. O status `oxegastei/image` representa a publicação
no GHCR. A saúde do serviço instalado é verificada no servidor.

O timer consulta os dois repositórios públicos por HTTPS a cada cinco
minutos, com uma pequena variação. O agente só aceita digests SHA-256
registrados pelo GitHub Actions e confere o commit na imagem baixada.
O servidor não recebe comandos dos workflows. Mudanças no próprio agente,
nos arquivos Compose e nas unidades systemd exigem revisão e instalação
administrativa separada.

## Primeira publicação

1. Faça o merge do backend antes do frontend. No GitHub, em Packages
   da conta, torne públicos os pacotes `oxegastei-backend` e
   `oxegastei-web-frontend` após a primeira publicação de cada um.
   A visibilidade dos repositórios não é herdada automaticamente pelo GHCR.
2. Mantenha o Caddy em manutenção durante a preparação. O Compose usa a
   rede externa `oxegastei-web`. Só o backend entra também na rede interna
   `oxegastei-db`. Nenhum dos dois publica portas no host.
3. Em `/opt/oxegastei/deploy`, prepare `keys/privateKey.pem` e
   `keys/publicKey.pem` para o usuário 10001 do backend. Gere um par de
   produção exclusivo. Mantenha o diretório pai restrito a root.
4. Prepare fora do repositório o arquivo `backend.env` com permissão 0600.
   Use as variáveis documentadas em `.env.example` do backend. Configure
   MongoDB em `mongodb://mongodb:27017/db_gastei?authSource=db_gastei`,
   usuário `oxe_app`, senha da aplicação, banco `db_gastei`, segredo HMAC,
   emissor JWT, SMTP do SES em São Paulo com STARTTLS obrigatório e proxy
   confiável limitado ao Caddy. O Compose fixa os caminhos do par JWT.
   Publique o arquivo por renomeação atômica apenas quando tudo estiver
   pronto. Sem ele o agente ignora a instalação do backend.
5. Confirme a saúde dos dois serviços e o HTTPS antes de trocar a resposta
   de manutenção. Encaminhe /api/* para oxegastei-backend:8080 e o restante
   para oxegastei-frontend:8081. Mantenha /q/* inacessível ao público.

## Operação

- Verifique `systemctl status oxegastei-deploy.timer` e
  `journalctl -u oxegastei-deploy.service`. Para antecipar uma consulta,
  use `sudo systemctl start oxegastei-deploy.service`.
- O agente usa um bloqueio comum, instala primeiro o backend e confere
  /q/health/ready, a página inicial e o bundle do frontend. Uma troca pode
  interromper o serviço brevemente. Publique APIs retrocompatíveis.
- Em falha, restaura a imagem anterior daquele serviço ou remove a primeira
  instalação malsucedida. O estado fica em
  `/var/lib/oxegastei-deploy/{frontend,backend}.json`. O digest com falha
  fica bloqueado até nova versão. Falhas de download são tentadas novamente.
  Uma reversão da aplicação não desfaz alterações no banco de dados.
- Para pausar um serviço, crie `frontend.paused` ou `backend.paused` em
  `/opt/oxegastei/deploy`. Espere a execução atual terminar. Para retomar,
  remova apenas o marcador correspondente.
- Na instalação manual, copie deploy.py e os dois YAML para o diretório
  de deploy, as unidades para /etc/systemd/system e execute
  `sudo systemctl daemon-reload` e
  `sudo systemctl enable --now oxegastei-deploy.timer`. Restrinja a escrita
  desses arquivos a root. O acesso ao Docker dá controle do servidor.
