/**
 * Where today's filing has got to. A separate file so the context type and
 * the provider can both name it without one importing the other.
 */
export type ReportState = 'idle' | 'sending' | 'filed'
