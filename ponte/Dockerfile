# Imagem da ponte da JUCEMA. ponte/publicar.sh monta o contexto do build com
# este arquivo na raiz, mais package.json, package-lock.json, ponte/ e src/lib/.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NODE_NO_WARNINGS=1
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY ponte ./ponte
COPY src/lib ./src/lib
USER node
CMD ["node", "ponte/servidor.ts"]
