FROM node:20-alpine

# Set working directory to match relative path expectations for templates
WORKDIR /app/backend

# Copy package descriptors
COPY package*.json ./

# Install dependencies cleanly
RUN npm ci || npm install

# Copy application source code
COPY . .

# Expose API port
EXPOSE 5000

# Start command
CMD ["npm", "start"]
