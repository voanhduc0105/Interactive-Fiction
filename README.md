# Interactive Fiction

A small interactive-fiction application built with Node.js, Express, Prisma, and SQLite.

## Requirements

- Node.js and npm

## Setup

1. Clone the repository and open its directory:

   ```sh
   git clone <repository-url>
   cd Interactive-Fiction
   ```

2. Install the dependencies:

   ```sh
   npm install
   ```

3. Generate the Prisma client and apply the database migrations:

   ```sh
   npm run setup
   ```

   The default SQLite database is created at `prisma/dev.db`. This local database is ignored by Git.

## Run the application

Start the server:

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000) for the application. The stories API is available at [http://localhost:3000/api/stories](http://localhost:3000/api/stories).

## Database development

The Prisma schema is in `prisma/schema.prisma`, and committed migrations are in `prisma/migrations/`. After changing the schema, create and apply a migration with:

```sh
npx prisma migrate dev --name describe-your-change
```

## Tests

Tests are not configured yet; the current `npm test` script is a placeholder.
