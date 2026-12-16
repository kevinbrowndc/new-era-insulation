# New Era private admin

No pages or data are available to unauthenticated users. The signed-in panel is a blank workspace. No analytics, storage, role editor, or public menu link was added. Every response carries noindex/nofollow; robots.txt excludes the route, but Google sign-in is what actually protects the workspace.

## Deploy after visual approval

1. Set up a Google Auth Platform Web application OAuth client in a project owned by New Era. Use the External audience because the two accounts are separate Google accounts. In testing mode, add only the two approved accounts as test users. Use only the openid and email scopes. Set the exact production redirect URI: https://www.newerainsulationllc.com/admin/callback
2. In the existing Netlify project's environment variables, set these values using the Functions scope (or all scopes if the dashboard does not offer scoping). Do not use repository files or chat for secrets:
   - NEW_ERA_GOOGLE_CLIENT_ID: Google's Web application client ID
   - NEW_ERA_GOOGLE_CLIENT_SECRET: Google's Web application client secret
   - NEW_ERA_ADMIN_ORIGIN: https://www.newerainsulationllc.com (no trailing slash)
   - NEW_ERA_ADMIN_EMAILS: the two approved Google account emails, comma-separated
   - NEW_ERA_ADMIN_SESSION_SECRET: a random secret generated with `openssl rand -hex 32`
3. Merge and redeploy with Git-connected Netlify so the function is bundled. Confirm both approved accounts, an unapproved account, sign-out, direct signed-out visits and response headers. Do not treat the fixture-based unit tests as a live Google integration check. A separate test origin needs its own callback and environment settings; never reuse production secrets on previews.
4. Revisit Google's publishing status if long-running Testing mode is unsuitable. Leaving Google consent settings unchanged will not bypass the application's server-side allowlist.

Local tests: `npm ci && npm test`.
