# Security

Please report a weakness privately, through [a private report on GitHub](../../security/advisories/new), not in a public issue. Include the version and the steps to repeat it. Only the latest release gets fixes.

## What protects you

Text on a web page or in a message can try to give orders to an AI model. Shaheen is built so that a fooled model still can't do much alone:

- A model can only ask Shaheen for actions. It has no shell, files or other tools.
- Sending, deleting, paying, typing in a command window and clicking something unnamed wait for your yes. The check is in Shaheen's code, where the model can't talk its way past it.
- Password fields and password managers are off limits.
- `Esc` twice stops everything. Moving the mouse pauses it.
- Claude Code and Antigravity run with their own tools closed and only Shaheen's open, over a connection inside your PC that needs a fresh random token.
- Keys are never sent over an unprotected connection or on to a redirected address, and never reach the window that draws the interface.

Ways around any of these are the most useful reports.

## Known limits

- Whatever is visible in the active window can be sent to the model you connected.
- A button with a harmless name can still do something harmful.
- Releases aren't code-signed. Compare the SHA-256 on the release page.
