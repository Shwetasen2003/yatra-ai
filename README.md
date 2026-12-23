# Yatra AI – AI Travel Agent for India

## Features
- Asks the missing trip details (solo/group, date, train, flight or car)
- Searches trains and checks seat status
- Searches flight prices
- Finds the nearest station or airport and its distance
- Suggests nearby places to visit

## Tech stack
n8n, Claude (Anthropic), Postgres (chat memory), Google Places and Routes APIs, SerpApi (flights), IRCTC1 on RapidAPI (trains), HTML/CSS/JS front end

## Setup
(keep the old steps, with the changes below)

## Limitations
- It cannot book tickets.
- Train data comes from an unofficial API.
- Flight prices are indicative.



# Yatra AI – chat front end for the n8n travel agent

Plain HTML/CSS/JS. No build step.

## 1. Connect to n8n
1. In n8n, **Publish** the workflow (the Chat Trigger must be active).
2. Open the **ChatbotTrigger** node and copy the **Production URL**
   (looks like `https://YOUR-N8N/webhook/<id>/chat`).
3. Paste it into `config.js` as `CHAT_URL`.
4. In ChatbotTrigger, keep **Make Chat Publicly Available** on and set **Allowed Origins (CORS)**
   to your website's address (use `*` only while testing).

## 2. Run locally
    python -m http.server 8080
Open http://localhost:8080

## 3. Deploy
Upload the 4 files (`index.html`, `style.css`, `app.js`, `config.js`) to any static host
(Netlify, Vercel, GitHub Pages, Cloudflare Pages). Use HTTPS for both the site and n8n.

## Notes
- The chat session id is stored in the browser, so the agent remembers the conversation. "New trip" starts a new one.
- Never put API keys in these files. They belong in n8n credentials.
