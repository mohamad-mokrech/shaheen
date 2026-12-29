# Privacy

Shaheen has no server, no account of its own, no analytics and no ads. Nobody who works on it receives anything from your PC.

## What stays on your PC

- **Your voice.** Speech becomes text on your computer. Recordings aren't saved.
- **Direct commands**, such as "open Notepad".
- **Settings, what you taught it, and tips about apps**, in `%APPDATA%\Shaheen`. Say "what do you know about me" to see what it remembers, and "forget everything" to erase it. It refuses to remember passwords.
- **API keys and the ChatGPT sign-in**, encrypted by Windows so that only your Windows account can open them. A program that already runs as you could still ask Windows to open them.

## What is sent when you connect a model

For an open-ended task, or when a direct command can't find its target, Shaheen sends these to the service you chose, and to no other:

- your request, and your last 6 commands from the past 15 minutes;
- the text of the active window, and a picture of it unless you turn that off;
- what you asked it to remember about you, and its tips for that app.

If you chose "Claude, Gemini as backup", a task can go to both. That service's own terms and privacy policy apply to what it receives. With a model on your PC, nothing is sent.

Password managers are never read, and password fields are never typed into.

## Other connections

| When | Where |
|---|---|
| You agree to download a speech model | huggingface.co and its download servers |
| You check a key, or open its settings | the service the key is for |
| You connect ChatGPT | auth.openai.com and api.openai.com |
| You ask it to open or search a site | that site, in your browser |

## Erase everything

Disconnect ChatGPT in Settings, quit Shaheen from its icon near the clock, then delete its folder and `%APPDATA%\Shaheen`.
