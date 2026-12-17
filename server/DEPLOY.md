# Putting the Snow Day friends server online

Snow Day works fully without this. You only need it for the Friends features
(friend codes, lobbies, chat, mail planes, gifts, trades and the friends leaderboard).
It runs on Cloudflare's free plan, and everyone you play with connects to the same address.

## What you need
- A free Cloudflare account: https://dash.cloudflare.com/sign-up
- Node.js 18 or newer: https://nodejs.org

## Steps (about 5 minutes)
1. Open a terminal in this `server` folder.
2. Install the tools:
   ```
   npm install
   ```
3. Sign in to Cloudflare (this opens your browser):
   ```
   npx wrangler login
   ```
4. Publish the server:
   ```
   npx wrangler deploy
   ```
   When it finishes it prints an address like
   `https://snow-day.<your-name>.workers.dev`.
5. In Snow Day, open **Friends**, paste that address into **Server**, pick a name and press **Go online**.
   Send the same address to your friends so they can do the same.

## Good to know
- **Cost:** the free plan easily covers a group of friends. Durable Objects with SQLite are included in the free plan.
- **Your data:** the server stores names, friend lists, mail, trades and weekly key counts.
  It never stores sign-in secrets: each copy of Snow Day keeps a random key, and the server keeps only a scrambled (hashed) copy of it.
- **If the server is down:** Snow Day keeps working offline. Mail waits on the server and arrives when both of you are back.
- **Updating the server:** run `npx wrangler deploy` again. Everyone's progress is kept.
- **Sign-ups per day:** each internet address can make 5 new players a day. You can change that in `wrangler.toml` under `[vars]` (`REG_LIMIT`).
- **Testing on your own computer:** `npx wrangler dev --port 8787 --local`, then use `http://127.0.0.1:8787` as the server.

## Safety built in
- Mail and trades are friends-only. Waves and chat work only between friends or people in the same lobby.
- Chat filters bad words, strips links and limits how fast people can send.
  You can block or report anyone, and players reported by 3 different people are muted for a day.
- Trades need both players to confirm the same offer. Any change to an offer clears both confirmations,
  and the server checks both players still have the items at the moment of the swap.
- Presents sent as gifts are opened on the server, so nobody can pick what's inside.
- Only spare copies (duplicates) can be gifted or traded, so you can never give away the only copy you have.
