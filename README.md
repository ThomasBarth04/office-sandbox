# office-sandbox

Sandbox customer repo for the Office first-run validation. The office
developer temp edits files here, the app pushes and opens a PR, CI runs the
`test` check, the standing reviewer approves, the merge lane merges.

Try a first ticket: ask Michael to add a `hello.txt` file with the text
"sandbox ok" and run the smoke check.

`src/server/image.js` exports `decodeImagePath`, which decodes an encoded
executable/image path (percent-encoded, `file://` URL, quoted, or
shell-escaped) to the plain filesystem path, preserving spaces, so a packed
binary under a path like `My App.app/Contents/MacOS/My App` opens instead of
failing with ENOENT.
