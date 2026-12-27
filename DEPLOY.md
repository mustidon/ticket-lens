# Shared desk · operator notes

The public GitHub Pages app is a self-contained sandbox. The following option runs the shared desk under **/desk/** on a separate Docker host. It does not send the existing browser's data to a server.

## Named accounts

1. Generate a different random key per person with `python -c "import secrets; print(secrets.token_hex(32))"`. Store them in a password manager. Keys are bearer credentials. Do not commit them.
2. In your host's secret settings, supply DESK_USERS as a JSON object in this format (replace both placeholders, which deliberately fail validation):
   ```json
   {"reviewer":{"role":"viewer","key":"<unique viewer key>"},"operator":{"role":"editor","key":"<unique editor key>"}}
   ```
3. For a local trial export DESK_USERS and run `docker compose up --build --wait`. Open http://127.0.0.1:8000/desk/ and sign in with one account key. Try writing with each role. The API checks every read and write, not just the UI. Log out to clear the queue from the page. Rotate or revoke a key by changing the secret and recreating the service.

## Hosting checklist

- Build the repository Dockerfile, listen on container port 8000, expose only via HTTPS. Use a private managed PostgreSQL database with a dedicated database user able to create the tickets table. Set DATABASE_URL (including the provider's TLS requirements), REQUIRE_ACCOUNTS=1 and DESK_USERS. Do not expose the development Compose database.
- Mount a persistent directory writable by UID 10001 at /data for the separate SQLite review experiment. Run one instance for that experiment. Set rate limits and disable shared caching at the proxy. Use fictional tickets only. This is a portfolio prototype, not an identity provider or production help desk.
- Probe /desk/ for HTTP readiness. Verify /tickets without credentials returns 401, a viewer can read but gets 403 on writes, and an editor can create a synthetic ticket. Restart and confirm it persists. Missing account configuration in required mode returns 503.
- The API prediction endpoint is stateless and public. Queue and feedback records are protected in account mode. No password reset, public registration or email service is included.
