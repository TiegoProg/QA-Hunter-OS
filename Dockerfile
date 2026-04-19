FROM node:20-bookworm

WORKDIR /app

# Instalar dependencias npm primero (capa de cache)
COPY package*.json ./
RUN npm ci

# Instalar Chromium + todas sus dependencias de sistema
RUN npx playwright install chromium --with-deps

# Copiar fuente y compilar
COPY . .
RUN npm run build

ENV NODE_ENV=production

EXPOSE 3000

CMD ["npm", "start"]
