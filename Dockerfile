FROM node:22-bookworm-slim

WORKDIR /app

# Installation des outils de compilation requis pour les modules natifs Node.js (better-sqlite3)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copie des fichiers de configuration et dépendances
COPY package*.json .npmrc ./

# Installation propre avec gestion des peer-deps React Native / Expo
RUN npm install --legacy-peer-deps --no-audit --no-fund && npm rebuild better-sqlite3

# Copie du code source complet
COPY . .

# Dossier pour la base de données SQLite avec permissions d'écriture complètes
RUN mkdir -p /app/src/data && chmod -R 777 /app/src/data

ENV NODE_ENV=production

# Expose les ports potentiels sans forcer ENV PORT pour laisser Railway injecter sa variable dynamique
EXPOSE 5000 8080 3000

# Commande de démarrage du serveur avec tsx
CMD ["npm", "run", "start:server"]
