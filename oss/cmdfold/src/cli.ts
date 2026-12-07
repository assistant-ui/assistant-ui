#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fold } from "./index.ts";

const args = process.argv.slice(2);
const command = args.length ? args.join(" ") : readFileSync(0, "utf8");
process.stdout.write(`${fold(command)}\n`);
