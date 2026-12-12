import { generateContentManifest } from "./content/manifest.mts";

await generateContentManifest(process.cwd(), { appRoot: process.cwd() });
