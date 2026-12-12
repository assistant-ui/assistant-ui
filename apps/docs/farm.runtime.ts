import { markdownFallback } from "./lib/markdown-fallback";
import { requestErrorReporting } from "./lib/request-error-reporting";

export default { plugins: [markdownFallback, requestErrorReporting] };
