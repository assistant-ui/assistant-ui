#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fold } from "./index.ts";
import { printable } from "./printable.ts";

const args = process.argv.slice(2);
const command = args.length ? args.join(" ") : readFileSync(0, "utf8");
const folded = fold(command);
// On a terminal the control characters would be carried out instead of read, so a person looking at the layout there
// sees them as escapes. Output that is piped is still the command itself.
const shown = process.stdout.isTTY ? printable(folded) : folded;
process.stdout.write(`${shown}\n`);
if (shown !== folded)
  process.stderr.write(
    "cmdfold: control characters in the command are shown as \\uXXXX\n",
  );
