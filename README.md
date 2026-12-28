# Penko Thought

A notebook and whiteboard that works offline in your browser. Penko Thought is a free, open-source app for linked notes, mind maps, flashcards and tasks, all in one file you keep. Nothing passes through a server.

Open it at [thought.penkosoftware.org](https://thought.penkosoftware.org/).

## Features

- **Private by design**: no accounts, no tracking and no uploads. Your notebooks stay on your computer.
- **Saved as you work**: your notebook is still there after a refresh, with a list of files and a Trash.
- **Works offline**: after your first visit, the website opens without internet. The whole app is also one HTML file you can keep and open from disk.
- **Four kinds of page**: notes, boards, study decks and task tables, up to 500 pages in a notebook.
- **Notes**: write in Markdown, with a split view, lists that continue by themselves, tables, code, highlights, checklists, pictures and references.
- **Linked pages**: type `[[` and pick a page, or name a new one. Links follow a page when you rename it. Every page lists its backlinks, and the knowledge graph draws the connections.
- **Boards**: cards, connections, a pen and highlighter, shapes, four kinds of paper and five templates. Fold branches, group or stack cards, and present them one at a time.
- **Mind maps**: turn the headings and lines of a note into a board.
- **Study decks**: question and answer cards that come back after a minute, a day or longer, depending on how well you knew them.
- **Task tables**: columns by status or a table with your own text, number and date fields, plus sorting, filters, totals and a four-week timeline.
- **Planner**: a calendar that gathers the tasks from your notes and tables, with daily journal pages and tasks that repeat.
- **Habits**: mark each day and follow your streaks.
- **Search and tags**: find words, `#tags`, attachments and open tasks across the notebook.
- **Your notes are yours**: bring in a folder of Markdown files, and take every page out as Markdown.
- **Attachments**: keep files of up to 4 MiB inside a page.
- **Encryption**: optional password-protected files, browser copies and a private workspace that locks itself.
- **English and Spanish**, light and dark mode, and a focus mode for writing.

## How to use it

### Start a notebook

1. Choose **New**, or explore the example that opens with the app.
2. Choose **+ New page** in the **Pages** panel and pick a page type.
3. Select the title above a page to rename it, or to change its section and tags.
4. Choose **Save**, then **Notebook**. The `.pthought` file holds every page, so keep it safe.

### Saved as you work

Your notebook is saved in this browser as you edit, and the bar at the bottom shows **Saved in this browser**. It opens again after you refresh or close the page. Dark mode, the language and other display choices are remembered too.

- **My files**, inside **Files**, lists your work. The ✕ button moves a file to **Trash**, where you can restore it or delete it for good.
- If you edit the same file in two tabs, the later edit becomes a separate copy, so neither one is lost.
- **Undo** and **Redo** still work after a refresh. The latest steps are stored with the file and deleted with it.
- Protected notebooks and private workspaces are not kept this way. Encrypting a copy leaves the notebook in **My files** unless you tick **Also delete the copy without a password**.
- On a shared computer, move your files to **Trash** and delete them there when you finish.
- Clearing the site's data removes these files, and some browsers do it after a long time without a visit. Download a copy of anything important.

### Write and link notes

Choose **Write**, **Split** or **Read** above a note. The buttons over the text add the most common marks:

| Type | To get |
|---|---|
| `# ` `## ` `### ` | Headings |
| `**bold**` `*italic*` | Bold and italic |
| `++underline++` `~~strike~~` `==highlight==` | Underline, strikethrough and highlight |
| `- ` or `1. ` | A list. Press Tab to move an item in |
| `- [ ] ` | A task you can tick |
| `> ` | A quotation |
| `[[Page title]]` | A link to that page. `[[Page title\|other words]]` shows other words |
| `[words](https://…)` | A web link. You can also paste an address over selected words |
| ```` ``` ```` above and below | Code, shown exactly as written |
| `---` | A line across the page |

For a table, write the columns between bars, with a line of dashes under the headings:

```text
| Plant | Height |
|---|--:|
| Lavender | 60 cm |
```

Paste a picture where you want it to appear. A link to a page that does not exist yet has a dashed line, and choosing it creates the page. The **Links** panel lists the headings of the note.

Select some text while reading to change its style or send it to a board, study deck or task table.

### Bring in notes from another app

Drop a folder of Markdown files onto the window, or choose **Open** and select several files. Each file becomes a note, each folder becomes a section, and links, tags and the pictures in the folder are kept. A notebook holds up to 500 pages and 20 MB.

To take your notes elsewhere, choose **Save**, then **All pages as Markdown**.

### Draw a board

1. Choose **+ Card** to add a card, and drag it to move it. Double-click a card to edit it. Text or a picture pasted on the board becomes a card.
2. Choose **Connect**, then select two cards to join them.
3. Choose **Pen** to draw. Hold Shift while drawing a line, rectangle or ellipse for exact angles, squares and circles.
4. Choose **Overview** to find cards, group them or pin the order used by **Present**.

Scroll to zoom and drag an empty area to move around. **Fit** brings everything back into view. On a phone, some of these commands are under **Tools**.

### Plan your tasks

Open **Planner** from the **Pages** panel. Pick a day, type a task and choose **Schedule task**. It goes to that day's journal, or to the page you choose in **Add to**. In a task table, set a due date and **Repeat** to have a task move to its next date when you complete it.

### Protect your notes

- **Password-protected notebook**, in **Save**, encrypts the downloaded file.
- **Save encrypted version**, in **Library**, encrypts a copy in this browser.
- **Private workspace**, in **Library**, saves an encrypted recovery copy every minute while you edit, and locks the screen after five minutes without activity.

Passwords cannot be recovered. Normal files, plain browser versions and exported pages can be read by anyone who has them.

### Keyboard shortcuts

| Keys | Action |
|---|---|
| Ctrl / ⌘ + / | Find a tool |
| Ctrl / ⌘ + K | Search the notebook |
| Ctrl / ⌘ + S | Save a copy |
| Ctrl / ⌘ + Z | Undo |
| Ctrl / ⌘ + Shift + Z | Redo |
| Ctrl / ⌘ + P | Print the page |
| Ctrl / ⌘ + Alt + N | New page |
| Ctrl / ⌘ + B, I, U | Bold, italic, underline |
| Ctrl / ⌘ + E | Code |
| Ctrl / ⌘ + Shift + X, H | Strikethrough, highlight |
| Ctrl / ⌘ + Enter | Make or tick a task |
| Tab, Shift + Tab | Move a list item in or out |
| Esc | Leave focus mode |

## Files

| File | What it is | Can others read it? |
|---|---|---|
| `.pthought` | Your whole notebook | Yes, unless you chose a password |
| `.pprivate` | Encrypted backup of a private workspace | Only with the password |
| `.md` | One page as Markdown | Yes |
| `.zip` | Every page as Markdown, with its pictures | Yes |
| `.png` | A picture of a board | Yes |

Browser versions stay in this browser only. Clearing the site's data removes them, so download a file as well.

## Works with other Penko apps

- **Penko Writer**: open a `.penko` document as a note, or export any page as one.
- **Penko Calc**: import a range of values from a `.pcalc` workbook, or export a task table.
- **Penko Show**: open the text of a `.pshow` presentation as a note, or turn a note into slides.
- **Penko Paint**: add a `.ppaint` drawing to a note or board as a picture.

You can also open Markdown and text files, and add PNG, JPEG and WebP pictures.

## Run it on your computer

**You need:** Node.js 22

```bash
npm install
npm run dev        # http://localhost:3113/
```

## Build

```bash
npm run build      # output in dist/
```

`dist/Penko-Thought.html` is the complete app in one file. Open it directly in Firefox or Chromium.

## Tests

```bash
npm run typecheck
npm test
```

## Technology

React 19 and TypeScript, built with Vite. Encryption uses the browser's own Web Crypto (PBKDF2 and AES-GCM).

## Status

Penko Thought is in beta. Keep a copy of important files.

## Support

Found a bug or have an idea? Please open an issue on GitHub.

## License

Penko Thought is free software under the GNU General Public License v3.0. You can use, study, change and share it, as long as you share your changes under the same license. See [LICENSE.md](LICENSE.md).
