import { createRequire } from "node:module";
import { text } from "node:stream/consumers";

// Runs the jscodeshift CLI on the files that stdin lists as a JSON array. Its
// own --stdin skips a path that has a line break in it, or a character that is
// split between two reads of the pipe.
const files: string[] = JSON.parse(await text(process.stdin));
process.argv.splice(2, 0, ...files);

createRequire(import.meta.url)("jscodeshift/bin/jscodeshift.js");
