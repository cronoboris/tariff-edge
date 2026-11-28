FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev || true

COPY . .

EXPOSE 3000

# Default starts Apify Actor when running inside Apify Cloud (APIFY_IS_AT_HOME=1),
# otherwise runs the standalone REST API + MCP Server + Web App.
CMD ["sh", "-c", "if [ \"$APIFY_IS_AT_HOME\" = \"1\" ]; then node src/apify-main.mjs; else node src/server.mjs; fi"]
