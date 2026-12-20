# Se construye desde la raíz: docker build -f ayuda/Dockerfile -t flp-ayuda .
FROM node:25-alpine
WORKDIR /app
COPY ayuda/*.mjs ayuda/panel.html ayuda/panel.js ./ayuda/
COPY ayuda/material ./ayuda/material
RUN rm ayuda/local.mjs ayuda/evaluar.mjs
COPY app/content/help ./app/content/help
ENV NODE_ENV=production PORT=8080
USER node
EXPOSE 8080
CMD ["node", "ayuda/servidor.mjs"]
