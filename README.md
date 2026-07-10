# 🐶 DogGotchi — Dog Walk Tracker

A Tamagotchi-style virtual dog that tells you when it's time for a walk. It runs
in any browser **and** installs on your phone's home screen like a native app
(it's a PWA — Progressive Web App). No app store, no accounts, works offline.

![A retro Tamagotchi device with a happy cartoon dog on a green LCD screen](icons/icon-512.png)

## How it works

The dog's mood is driven by a **need meter (0–100%)** that combines two things:

1. **A live timer** — the meter fills up over the "restless after N hours" window
   you set (default 6 h) since the last walk.
2. **Scheduled walk times** — when one of your set times (default 8:00 / 13:00 /
   19:00) passes without a walk, the meter spikes and keeps climbing until you go.

The dog reacts continuously as the meter rises:

| Meter | Mood | What you see |
|------:|------|--------------|
| 0–25% | 😄 Happy | Tongue out, big bouncy hops, fast tail wag |
| 25–50% | 🙂 Good | Gentle idle bob |
| 50–75% | 😟 Antsy | Worried brows, a sweat drop, shivering |
| 75–92% | 😰 Needs to go | Urgent hopping, red "!" alert |
| 92–100% | 🚨 Desperate | Frantic shaking… and an accident 💩 |

Tap **🦮 Walk** whenever you take the dog out — the meter resets and the dog
celebrates. **📊 Stats** shows walks today, your day-streak, total walks, and
recent history. **⚙️ Setup** lets you rename the dog, change scheduled times,
adjust the timer, and turn on reminders/sound. Everything saves locally on the
device.

## Run it locally

You don't need Node or Python. From this folder:

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8080
```

Then open <http://localhost:8080> in your browser. (Serving over `http://` —
not opening the file directly — is required for the app to install and work
offline.)

## Install on your phone

Deploy it to the web (below), open the URL on your phone, then:

- **iPhone (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** menu ⋮ → **Install app** / **Add to Home Screen**.

It then opens full-screen with its own icon, just like a native app.

## Deploy to the web (free)

The whole app is static files, so any static host works. Easiest options:

- **Netlify Drop:** go to <https://app.netlify.com/drop> and drag this
  `DogGotchi` folder onto the page. You get a live URL in seconds.
- **Vercel:** `vercel` in this folder (or import the repo on vercel.com).
- **GitHub Pages:** push this folder to a repo, then Settings → Pages → deploy
  from the `main` branch root.

> HTTPS is required for PWA install + notifications. All three hosts above give
> you HTTPS automatically.

## About reminders

Notifications fire while the app is open (and shortly after, on Android). True
background push while the app is fully closed needs a push server, which this
offline-first version intentionally skips. For reliable nudges, keep DogGotchi
added to your home screen.

## Files

```
index.html              app markup (the Tamagotchi device + 3 views)
styles.css              retro device shell, LCD, and mood animations
app.js                  state, need/mood logic, walks, reminders, sound
sw.js                   service worker (offline cache + notification clicks)
manifest.webmanifest    PWA metadata (name, icons, colors)
icons/                  app icons (generated)
tools/serve.ps1         tiny local static server for testing
tools/make-icons.ps1    regenerates the icons
```

Made with 🐾
