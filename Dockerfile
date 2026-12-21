# Small production image for the to-do API
FROM node:20-alpine
WORKDIR /app
# Copy manifests first so the dependency layer is cached between builds
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
