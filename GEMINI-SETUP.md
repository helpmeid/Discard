# Gemini in Discard

For personal use in Discard 6.1.17 and later:
1. Create a dedicated Gemini API key at https://aistudio.google.com/apikey.
2. Use a restricted key for the Gemini API in a project without paid billing.
3. Open the Gemini (✦) tab in Discard and paste the key into the Connect screen.
4. Click Connect Gemini. Discard checks available models directly with Google and chooses a compatible text model.
5. Start chatting. No Worker, backend URL or separate access token is required.

The personal API key is kept only in JavaScript memory until reload, sign-out or disconnect. It is not written to browser storage, the repository, account data or Discard chat history. The request goes directly to Google's Gemini API. Browser-based keys can still be exposed to scripts, extensions or developer tools, so this is for private testing only, not a secure production integration. Google recommends a server-side key for deployed shared applications. Never share your key. Review model availability, quotas, eligibility and charges in Google AI Studio. If your network does not permit access to Gemini, the feature cannot connect.

The optional gemini-worker.mjs file remains available as a starting point for a future authenticated, rate-limited server-side integration.
