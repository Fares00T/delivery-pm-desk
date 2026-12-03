# Delivery PM Desk

A personal workspace for a food-delivery product manager: a single page, plus two small
server functions on Vercel for the AI features.

- **Today**: day X of 90, a morning brief written by AI from your desk and today's
  meetings, open items, top priorities, metric status, open actions
- **Capture**: paste or dictate meeting notes; AI pulls out decisions, actions (owner, due
  date) and open questions, and adds them to your desk in one click
- **90-day plan**: Learn / Contribute / Own, people to meet, open questions
- **Backlog**: items ranked by RICE, each with a short spec you can copy
- **Spec writer**: describe an idea, answer 3 to 5 questions, get a full spec you can save
  to the backlog
- **Metrics**: log one value a week, see the trend, change and target status
- **Notes & decisions**: decisions, actions with owner and due date, notes
- **Weekly update**: a draft built from the last 7 days; **Polish with AI** rewrites it
  ready to send

## Where the data lives

Your desk is saved in the browser you use (localStorage). Use **Export backup** at the
bottom of the page regularly, and **Import backup** to move your desk to another device or
browser. Clearing your browser data deletes the desk.

When you use an AI button, the text involved (your notes, idea, draft, or a summary of your
desk for the brief) is sent to your Vercel function and from there to the Anthropic API.
Nothing is stored on the server. Check Yassir's rules before pasting confidential material.

## Turn on the AI features (once)

1. Create an API key at https://console.anthropic.com (Settings → API keys) and add a
   payment method under Billing. Each AI action costs roughly a few cents.
2. In this folder, add two settings to the Vercel project. Each command asks for the value:

   ```
   vercel env add ANTHROPIC_API_KEY production
   ```

   ```
   vercel env add DESK_PASSCODE production
   ```

   `DESK_PASSCODE` is any long phrase you choose. It stops other people from using your
   key through the site, which is public.
3. Redeploy so the settings take effect:

   ```
   vercel deploy --prod
   ```

4. Open the site, click **Settings**, and enter the same passcode.
5. Optional: in Google Calendar, open your calendar's settings, copy **Secret address in
   iCal format** and paste it in Settings. The brief then lists today's meetings. If your
   company has turned that address off, type your meetings in the brief's agenda box
   instead (one per line, like `10:00 Ops sync`).

Until steps 1 to 3 are done, the AI buttons show a "not set up yet" message; everything
else works.

## Run locally

```
npm install
vercel dev
```

`vercel dev` reads the settings from `vercel env pull`. Opening `index.html` directly also
works, without the AI features.

## Deploy

Pushing to `main` on GitHub deploys to Vercel automatically. To deploy by hand:

```
vercel deploy --prod
```
