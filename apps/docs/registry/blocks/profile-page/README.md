# Profile

Who is chatting, and how many messages they sent each day of the last year, on the Heat graph element.

- `components/profile/profile.tsx`: `Profile()`, no props. It counts the messages in the chats saved in this browser (full chat's `lib/saved-chats.ts`, IndexedDB) and adds them to a made-up year.
- `lib/sample-activity.json`: the made-up year, one count per day, oldest first, ending yesterday. Remove it to show only real counts.
- `app/profile/page.tsx`: the page on its own.

Full chat shows it as its Profile page. `lib/saved-chats.ts` belongs to full chat and is installed with this block.
