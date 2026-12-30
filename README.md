# Vercel deployment

Deploy the client and API as two separate Vercel projects from this repository.
Each project uses the `vercel.json` in its configured root directory:

1. Create a project with the root directory set to `server`. Use `npm run build` as
   the build command and leave the output directory empty. Vercel serves the
   Express app through `api/index.ts`; do not run `src/server.ts` as a Vercel
   function.
2. Create another project with the root directory set to `client`. Use
   `npm run build`; Vercel serves the Vite output from `dist`.
3. Add the server variables listed in `.env.example` to the server project's
   Vercel environment settings. `PORT` is optional on Vercel. Set `CLIENT_URL`
   to the deployed client origin, without a trailing slash.
4. Set `VITE_BACKEND_API_URL` in the client project's Vercel environment settings
   to the deployed server URL followed by `/api/v1`, for example
   `https://your-api.vercel.app/api/v1`. Redeploy the client after setting it.

The server requires a reachable MongoDB `DATABASE_URL` and the credentials for
the integrations it uses. Keep all secrets in Vercel environment settings; do
not commit real values to either `.env` file.

For local development, copy `server/.env.example` to `server/.env` and
`client/.env.example` to `client/.env`, fill in the required values, then run
`npm run dev` from each project directory.
