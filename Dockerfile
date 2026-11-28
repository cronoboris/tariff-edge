FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3000

# Starts Apify Actor inside Apify Cloud (APIFY_IS_AT_HOME=1),
# otherwise starts the standalone REST API + MCP Server + Web App.
CMD ["sh", "-c", "if [ \"$APIFY_IS_AT_HOME\" = \"1\" ]; then node src/apify-main.mjs; else node src/server.mjs; fi"]
