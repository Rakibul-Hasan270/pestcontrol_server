# Deploy the API to Render

The API is a long-running Express service backed by Prisma and MongoDB.
`render.yaml` configures Render to build and start it from this folder.

1. Push this repository to GitHub and create a Render **Blueprint** using that
   repository. Set the Blueprint Path to `render.yaml` and Render will
   create `service-market-api`.
2. Fill in the required environment variables marked as secret in the
   Blueprint. Use the values from `.env.example`;
   `DATABASE_URL` must point to a reachable MongoDB database.
3. Wait for the first deploy to finish and copy the service URL, for example
   `https://service-market-api.onrender.com`.
4. Set `VITE_BACKEND_API_URL` in the Render client project's environment
   variables to that URL plus `/api/v1`, for example
   `https://service-market-api.onrender.com/api/v1`, then deploy the client.
5. Add `CLIENT_URL` to the Render API service's environment settings, using the
   deployed Render client origin without a trailing slash, then redeploy the API.
   Add `SUPER_ADMIN_PHONE` and `FIREBASE_PROJECT_ID` there too if those optional
   features are configured. Update `CLIENT_URL` and redeploy if the client URL
   changes.

Render supplies `PORT`; the API listens on it. Prisma Client is generated during
the build. When a schema change needs to be pushed to MongoDB, run
`npm run prisma:push` from the API repository root with the production
`DATABASE_URL` set.
Firebase social login requires `FIREBASE_PROJECT_ID` plus either
`FIREBASE_SERVICE_ACCOUNT_JSON` or both `FIREBASE_CLIENT_EMAIL` and
`FIREBASE_PRIVATE_KEY`. Store the Firebase service-account credentials in
Render Environment Variables; do not add the service-account JSON file to Git.
Never commit real credentials or service-account JSON files.

For local development, create `.env` from `.env.example`, fill in the required
values, then run `npm install` and `npm run dev` from the API repository root.
