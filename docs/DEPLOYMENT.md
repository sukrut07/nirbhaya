# Deploy the isolated sandbox

Build and run the standalone server locally first. The Dockerfile uses `dist/prototype/server.js` as its entry point and includes only approved public assets and documents. Cloud Run supplies `PORT` and terminates HTTPS. Production mode requires secure workspace cookies.

In an authorized Google Cloud project, enable Cloud Run, Cloud Build, Artifact Registry and Secret Manager. Use a dedicated service account and grant it access to the relevant secret only. For a public, single-instance memory sandbox, set the applicable project/region variables in your shell and run:

```sh
gcloud run deploy nirbhaya-sandbox --source . --region "$NIRBHAYA_REGION" \
  --service-account "$NIRBHAYA_RUNTIME_ACCOUNT" --allow-unauthenticated \
  --max-instances 1 --memory 512Mi --cpu 1 --timeout 30
```

Set `PUBLIC_BASE_URL` to the returned, verified HTTPS origin, and smoke test all public links. To enable Gemini, set `PROTOTYPE_GEMINI_MODEL` and bind `GEMINI_API_KEY` through Secret Manager. Set a provider quota and billing limit for public use.

Optional durable storage uses a dedicated Firestore sandbox project configured with `PROTOTYPE_FIRESTORE_PROJECT`. Grant datastore access to the runtime account in that project. Apply the Firestore Security Rules to the sandbox project through the approved deployment path. Configure a TTL policy on `prototypeWorkspaces.deleteAfter`. This is a synthetic workspace store. It has no external notification workers. To exercise it in the local emulator, set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, `PROTOTYPE_FIRESTORE_PROJECT=demo-nirbhaya` and `PORT=8081`.

Run `npm run smoke:deployment` with the verified `PUBLIC_BASE_URL`. Check `/api/health`, `/api/ready`, `/prototype`, `/evaluation`, `/llms.txt`, `/robots.txt`, `/llms-full.txt`, `/robot.md`, `/evidence-summary.md`, and `/sitemap.xml` from a signed-out session. Verify manual entry, role transitions and the actual provider mode. Update the project manifest with verified URLs only.

[Cloud Run container contract](https://docs.cloud.google.com/run/docs/container-contract)
