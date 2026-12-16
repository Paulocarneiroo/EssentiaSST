# EssentiaSST

Sistema web de Segurança e Saúde no Trabalho (SST) para micro e pequenas empresas, com geração dos eventos de SST do eSocial.

A partir de um único cadastro de colaboradores, atestados de saúde ocupacional (ASO), riscos e acidentes, o sistema acompanha a aptidão dos colaboradores, monta o inventário de riscos e gera os arquivos XML dos eventos S-2210, S-2220 e S-2240.

## Estado atual

O sistema é um protótipo funcional.

- O envio ao eSocial é feito a um simulador local, que aceita ou rejeita cada evento e devolve um protocolo fictício.
- O cliente do serviço oficial do governo ainda não foi implementado, porque exige certificado digital ICP-Brasil.
- O sistema ainda não foi usado em produção.

## Estrutura do repositório

| Pasta | Conteúdo |
|---|---|
| `backend/` | API em TypeScript, com Node.js, Express, Prisma e PostgreSQL |
| `frontend/` | Interface em React, com Vite |
| `docs/` | Regras de negócio e documentos do projeto |

O back-end segue a arquitetura de portas e adaptadores. As regras de negócio ficam em `backend/src/domain` e `backend/src/application`, e as implementações de banco de dados, de segurança e de acesso ao eSocial ficam em `backend/src/infrastructure`.

## Requisitos

- Node.js 20 ou superior
- npm

O banco de dados é o PostgreSQL. Em desenvolvimento, ele pode ser iniciado pelo próprio Prisma, sem Docker, ou pelo Docker Compose.

## Como executar

### Back-end

```bash
cd backend
npm install
cp .env.example .env
npx prisma dev --name essentiasst --detach
npm run db:migrate
npm run dev
```

O arquivo `.env.example` traz as URLs das portas padrão do `prisma dev`. Se o comando usar outras portas, copie para o `.env` as URLs mostradas por `npx prisma dev ls`.

Para usar o Docker Compose no lugar do `prisma dev`, execute `docker compose up -d` na pasta `backend` e ajuste a variável `DATABASE_URL` no `.env`, conforme o comentário do `.env.example`.

Com a configuração padrão, a API responde em `http://localhost:3000/api`, e a documentação das rotas fica em `http://localhost:3000/api/docs`.

### Front-end

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

A interface abre em `http://localhost:5173`. A variável `VITE_API_BASE_URL` do `.env` indica o endereço da API.

## Testes

```bash
cd backend
cp .env.example .env
npm test
```

Os testes de unidade não usam banco de dados nem rede. O arquivo `.env` precisa existir, porque a configuração é lida no início da execução.

## Configuração do eSocial

As variáveis abaixo ficam no `.env` do back-end.

| Variável | Uso |
|---|---|
| `ESOCIAL_CLIENTE` | `sandbox` usa o simulador local. `govbr` está reservado para o serviço oficial, ainda não implementado |
| `ESOCIAL_AMBIENTE` | Ambiente informado nos eventos. O padrão é `PRODUCAO_RESTRITA` |
| `ESOCIAL_TAXA_REJEICAO` | Proporção de rejeições simuladas, de 0 a 1, para exercitar o reenvio |

## Documentação

- [Regras de negócio, visão geral](docs/regras-de-negocio-alto-nivel.md)
- [Regras de negócio, detalhamento](docs/regras-de-negocio.md)

## Apoio

O sistema foi desenvolvido na Universidade Estadual da Paraíba (UEPB), Campus VII, em projeto de iniciação tecnológica do programa PIBITI, com bolsa do Conselho Nacional de Desenvolvimento Científico e Tecnológico (CNPq).

## Licença

O código é distribuído sob a licença MIT. O texto está no arquivo [LICENSE](LICENSE).
