#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fold } from "./index.ts";
import { output } from "./printable.ts";

const args = process.argv.slice(2);
const command = args.length ? args.join(" ") : readFileSync(0, "utf8");
const { stdout, stderr } = output(fold(command).text, process.stdout.isTTY);
process.stdout.write(stdout);
process.stderr.write(stderr);
