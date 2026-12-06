FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY frontend ./frontend
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY public/prototype ./public/prototype
COPY --from=build /app/public/prototype/workspace.js ./public/prototype/workspace.js
COPY public/assets/nirbhaya.svg public/assets/icons.svg public/assets/pune-walk.webp public/assets/poppins-*.woff2 ./public/assets/
COPY ROBOT.md llms.txt llms-full.txt ai.txt humans.txt AGENTS.md SECURITY.md API_DOCUMENTATION.md DEMO_GUIDE.md FINAL_QA_REPORT.md REQUIREMENTS_AUDIT.md FEATURES.json PROJECT_MANIFEST.json EVALUATION.json openapi.json ./
COPY .well-known/security.txt ./.well-known/security.txt
COPY docs/ARCHITECTURE.md docs/AI_EVALUATION.md docs/LIMITATIONS.md docs/DEMO.md docs/JUDGING_ALIGNMENT.md docs/prototype.openapi.json ./docs/
COPY frontend/web/public/evidence-summary.md ./frontend/web/public/
COPY evaluation/datasets/nirbhaya-safetybench.jsonl ./evaluation/datasets/
COPY evaluation/results/gemini-results.json ./evaluation/results/
USER node
EXPOSE 8080
CMD ["node", "dist/prototype/server.js"]
