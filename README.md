# Snow Day

Cozy snow for your desktop, on Mac and Windows. Snow falls over your windows while you work, piles up on their edges and gets plowed away. Typing earns Candy Cane Crowbars to open presents, and it all stays out of your way.

![Snow Day: the holiday train rolling past snowy windows](website/shots/train.jpg)

## Download

Get the latest version from the **[Releases page](../../releases/latest)**:

- **Mac** (Apple Silicon: M1, M2, M3, M4): `Snow-Day-3.1-Mac.zip`
- **Windows** 10 and 11: `Snow-Day-3.1-Windows.zip`

Each download has a `READ ME FIRST.txt` with the install steps.

**Mac:** unzip it, open Terminal, type `bash` and a space, drag `Install Snow Day.command` into the window and press Return. To let typing earn crowbars, switch on Snow Day in System Settings › Privacy & Security › Input Monitoring. Only the number of key presses is counted, never what you type.

**Windows:** unzip it anywhere and double-click `Snow Day.exe`. If Windows says "Windows protected your PC", click More info, then Run anyway.

## What's inside

- **Made for work:** clicks go straight through the snow, Focus mode keeps things quiet, and you can pause, hide or melt the snow any time (`Cmd/Ctrl+Alt+S` hides it).
- **Little moments:** snow plows, salt trucks and snowblowers, an hourly holiday train, surprise blizzards, snowmen, Santa's sleigh on Christmas Eve, and a snow globe when you step away.
- **Collecting:** presents with 242 items across six rarities, including a Christmas Spirit item in every category, a 99-level Winter Pass in December, daily quests and 44 achievements.
- **Friends:** friend codes, lobbies with chat bubbles, snowballs, mail planes that fly gifts between screens, and safe trades.

## Playing with friends

The Friends features need a small server that one person sets up once, free, on Cloudflare. See [server/DEPLOY.md](server/DEPLOY.md). Everything else works offline.

## Building it yourself

You need [Node.js](https://nodejs.org) 18 or newer.

```
npm install
npm start            # run it
npm run build:mac    # build the Mac app into dist/
npm run build:win    # build the Windows app into dist/
```

## The website

`website/` holds the Snow Day web page: the trailer, screenshots and download links. It can be served as-is, for example with GitHub Pages.
