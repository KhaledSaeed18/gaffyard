/**
 * The port for error reporting (DEC-32): what the error pages could not keep from the visitor goes here.
 * There is no service yet, so its one adapter does nothing. The browser logs these errors itself.
 */
type ReportError = (error: unknown) => void;

const toNowhere: ReportError = () => undefined;

export const reportError: ReportError = toNowhere;
