# Oxe, Gastei! — frontend

## Publicação com Docker Compose

Use o mesmo servidor Docker do backend. O Compose do backend precisa ter criado a
rede antes de subir o frontend. A publicação funciona com um contexto Docker
remoto, pois a imagem inclui os arquivos da aplicação e a configuração do Nginx.

Na raiz do frontend, confira o contexto e a rede do backend no PowerShell.

```powershell
docker context show
docker inspect oxegastei-backend --format '{{range $name, $network := .NetworkSettings.Networks}}{{println $name}}{{end}}'
```

O padrão é a rede `oxegastei-backend_default` e a porta pública `8081`.
Se precisar alterar algum desses valores, defina apenas a variável correspondente
em um arquivo `.env` na raiz do frontend.

```dotenv
BACKEND_REDE=oxegastei-backend_default
FRONTEND_PORTA=8081
```

Para publicar a primeira versão ou atualizar uma instalação existente, execute

```powershell
docker compose up -d --build
docker compose ps
```

Abra `http://IP_DO_SERVIDOR:8081`. Com Docker local, use
`http://localhost:8081`. Para acompanhar o serviço, rode
`docker compose logs -f frontend`.

O Nginx serve o build do Vite e encaminha as chamadas de `/api/` para
`oxegastei-backend:8080` pela rede interna. A porta publicada pelo backend no
host pode ser diferente. O estado `healthy` indica que o Nginx serve o HTML.
Se o app abrir e a API responder com 502, confira se o backend está em execução
e se os dois contêineres compartilham a rede configurada.

Para parar apenas o frontend, execute `docker compose down` nesta pasta.
Se precisar remover a rede com `docker compose down` no projeto do backend,
pare e remova primeiro o frontend. Depois suba o backend e em seguida o frontend.
