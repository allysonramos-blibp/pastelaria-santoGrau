# Guia de Deploy: Um Minuto — Recursos Pedagógicos

Este guia ensina como colocar a loja **Um Minuto** no ar com sincronização em nuvem e PWA:
- **Banco de Dados:** Neon (PostgreSQL Serverless) ou fallback JSON local
- **Servidor & API:** Render (Node.js Express nativo)
- **Frontend & PWA:** React + Vite integrado ao mesmo servidor

---

## PARTE 1: Banco de Dados Neon (PostgreSQL)

1. Acesse **[neon.tech](https://neon.tech)** e entre na sua conta.
2. Copie a **Connection string** (`postgresql://...`) do seu projeto.
3. Nunca cole a senha do banco no GitHub — use sempre as variáveis de ambiente do Render.

---

## PARTE 2: Publicar no Render

1. No **[render.com](https://render.com)**, clique em **New + > Web Service** e conecte seu repositório.
2. Configure:
   - **Name:** `um-minuto-pedagogico`
   - **Root Directory:** *(deixe em branco)*
   - **Environment / Runtime:** `Node`
   - **Build Command:** `npm install --legacy-peer-deps && npm run build`
   - **Start Command:** `npm start`
3. Em **Environment Variables**, adicione:
   - `DATABASE_URL`: sua connection string do Neon
   - `JWT_SECRET`: uma chave aleatória forte
   - `ADMIN_DEFAULT_PASSWORD`: senha inicial do administrador
   - `MANAGER_DEFAULT_PASSWORD`: senha inicial da gerente
   - `NODE_ENV`: `production`
4. Clique em **Manual Deploy > Deploy latest commit**.
