<div align="center">
<img src="ui/icon.png" width="104" alt="">

# Shaheen · شاهين

**Talk to your PC, or type, and it does it.** Free and open source, for Windows, in Arabic and English.

[**Download for Windows**](../../releases/latest) · [اقرأها بالعربي](README.ar.md) · [Privacy](PRIVACY.md)

Created by [**Mohamad Mokrech**](https://github.com/mohamad-mokrech)

<img src="docs/pictures/en-reply.png" width="760" alt="Shaheen has exported a report and wrote its reply next to the button it pressed">
</div>

## What it does

- **Acts on your screen.** "Open Calculator then click 7", "search for the weather in Beirut", "rename this file to Report". You see its own pointer move, and every step as it happens.
- **Shows you how.** Ask where something is, and it draws numbered notes on the real buttons.
- **Understands Levantine Arabic** and English, spoken or typed.
- **Direct commands need no account.** They are understood on your PC, and so is your voice.
- **Learns.** "Remember that my reports are in Documents", "when I say *morning*, open Outlook then Chrome", "learn Paint".
- **Asks first** before it sends, deletes, pays or runs a command, and leaves passwords to you.
- **Stops at once.** Press `Esc` twice, or just move the mouse to take over.

<div align="center"><img src="docs/pictures/en-guide.png" width="760" alt="Three numbered notes drawn on the buttons of an app"></div>

## Install

1. Download `Shaheen-…-windows-x64.zip` from [the latest release](../../releases/latest).
2. Right-click it, choose **Extract All**, and open `Shaheen.exe` in the extracted folder.
3. Windows may say it doesn't recognise the app, because it isn't code-signed. You can compare the file with the SHA-256 on the release page, or [build it yourself](#build-it-yourself). Then choose **More info**, **Run anyway**.

You need 64-bit Windows 10 or 11. The first time you use your voice, Shaheen asks before it downloads a speech model (200 MB to 1.6 GB, your choice).

Press `Ctrl + Alt + Space` and speak. If another app uses that shortcut, Shaheen picks another and shows it when it opens.

## Connect a model

For open-ended tasks and questions, connect a model in **Settings**. Use what you already have:

<img align="right" src="docs/pictures/en-connect.png" width="330" alt="The connection page: none, my plan, API key, on this PC">

| Your plan | How it connects |
|---|---|
| **ChatGPT** | *Continue with ChatGPT* opens OpenAI's page in your browser. |
| **Claude** | Install [Claude Code](https://code.claude.com/docs/en/setup) and sign in to it. |
| **Gemini** | Install [Antigravity CLI](https://antigravity.google/docs/cli) and sign in to it. |

| Your API key | |
|---|---|
| **OpenAI, Anthropic, Google** | Paste the key; Shaheen lists the models it can use. |
| **Another service** | Any address that speaks the OpenAI chat format, such as OpenRouter. |

**On this PC:** [Ollama](https://ollama.com), LM Studio or a similar server. Nothing leaves your computer.

Good to know:

- Keys and the ChatGPT sign-in are encrypted by Windows for your user account. Each goes only to its own service.
- Using a ChatGPT plan in open-source apps is a [preview from OpenAI](https://developers.openai.com/siwc/token-sharing-open-source). It may not be available for every account, and the admin of a work or school account can block it.
- Shaheen doesn't offer a Claude or Google sign-in and never touches those logins. It starts the official app that you installed, unmodified, and that app talks to its own service. Anthropic's [rules](https://code.claude.com/docs/en/legal-and-compliance) don't say in so many words how they apply to an app like this one. If that matters to you, use an API key.
- An API key is billed by use, separately from any subscription.

## Limits, plainly

- An AI model can misread a screen. Watch it on anything that matters, and read what it asks before you say yes.
- Apps that don't describe their buttons to Windows, such as many games, work less well.
- It hasn't been tested with several screens, and the speech tests used recordings rather than many real voices.
- Windows doesn't let it control apps that run as administrator.

## Build it yourself

You need Windows and [Node.js](https://nodejs.org) 22.12 or later. The C# compiler that comes with Windows builds the part that sees and acts.

```
npm ci
npm run setup
npm start
```

`npm test` runs the quick tests and `npm run release` makes the download. [CONTRIBUTING.md](CONTRIBUTING.md) explains how the code is laid out.

## License

[MIT](LICENSE). The parts made by others are listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Shaheen (شاهين) is Arabic for the peregrine falcon. It is an independent project, inspired by the idea of OpenAI's Skydive and sharing none of its code, name or design. It isn't made, approved or supported by OpenAI, Anthropic, Google or Microsoft; their names belong to them.
