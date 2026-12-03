# Delivery PM Desk

A personal workspace for a food-delivery product manager, as a single static page:

- **Today**: day X of 90, open items for the current phase, top priorities, metric status, open actions
- **90-day plan**: Learn / Contribute / Own, people to meet, open questions
- **Backlog**: items ranked by RICE, each with a short spec you can copy
- **Metrics**: log one value a week, see the trend, change and target status
- **Notes & decisions**: decisions, actions with owner and due date, notes
- **Weekly update**: a draft built from the last 7 days

## Where the data lives

Everything is saved in the browser you use (localStorage). Nothing is sent to a server.
Use **Export backup** at the bottom of the page regularly, and **Import backup** to move
your desk to another device or browser. Clearing your browser data deletes the desk.

## Run locally

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

## Deploy on Vercel

No build step. From this folder:

```
vercel --prod
```

or import the GitHub repository at vercel.com/new and click Deploy (framework preset: Other).
