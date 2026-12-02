# Gemini in Discard

The new Gemini tab is a text-chat client. It does not contain a Google API key and cannot answer until you deploy and configure its backend.

## Private setup (one owner or trusted users)
1. In Google AI Studio (https://aistudio.google.com/apikey), create a Gemini API key for an eligible project. Review Google’s API terms, billing and quota limits.
2. In your own Cloudflare account, create a Worker. Copy the contents of gemini-worker.mjs into the Worker editor and deploy it.
3. In the Worker's Settings > Variables and Secrets, add GEMINI_API_KEY as a secret. Add DISCARD_AI_TOKEN as a separate randomly generated secret (at least 32 characters). Do not use the Google key as this token.
4. Optionally configure GEMINI_MODEL to a supported Gemini model for your project (default gemini-4-hydrogen). Set ALLOWED_ORIGINS to the exact HTTPS origin of your authorized Discard host; default https://helpmeid.github.io. Do not allow arbitrary origins or null/file origins.
5. In hosted Discard, click the star-shaped Gemini button, Connect, and enter the Worker HTTPS URL ending in /chat and the separate DISCARD_AI_TOKEN. Do not put either credential in GitHub, chat messages, or shared screenshots.
6. Send a test message. The token and conversation are kept in the browser's memory until sign-out or reload, not synced or saved to the account. Prompts are sent to the configured Worker and Google.

This is a private starter, not a public multi-user service. Before sharing with many users, add server-verified per-user authentication, rate limiting and quota/billing controls. CORS alone is not authentication. Keep your token private and rotate it if disclosed. The Worker does not provide image uploads or group-chat AI. It does not bypass school or organization network restrictions.
