# Notes To Self

Answers to things agents here keep working out again. Search before you dig:

```sh
grep -n -i -A8 "keys:.*<word>" docs/notes-to-self.md
```

If something took more than two failed tries to learn, add it in the same
change: a question as the heading, a `keys:` line of words to search for, then
at most five lines with the exact command and one gotcha. Correct an entry you
find wrong. Keep at most 25 entries; fixing the cause beats writing a note.

### How do I check a spec against the Lab's older runtime?

keys: game GameSpec Lab parity pinned tags count

Run `node scripts/lab-parity.mjs <lab checkout>` from this repo.
The Lab pin at `7648a30` supports counters in transitions. Courier Run
uses a pickup counter and two spawns of one patrol kind on both runtimes.
