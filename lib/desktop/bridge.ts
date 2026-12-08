export interface DesktopVersionInfo {
  version: string;
  electron: string;
  platform: string;
}

export interface DesktopGoogleAuthResult {
  success: boolean;
  idToken?: string;
  accessToken?: string;
  error?: string;
}

export interface DesktopExportPdfResult {
  saved: boolean;
  filePath?: string;
  cancelled?: boolean;
  error?: string;
}

export interface DesktopUpdateStatusPayload {
  status:
    | "idle"
    | "checking"
    | "available"
    | "not-available"
    | "downloading"
    | "downloaded"
    | "error";
  version?: string;
  percent?: number;
  message?: string;
}

export interface MedhaviDesktopBridge {
  readonly isDesktop: true;
  readonly platform: string;
  getVersion(): Promise<DesktopVersionInfo>;
  signInWithGoogle(): Promise<DesktopGoogleAuthResult>;
  setExamFocusMode(options: {
    active: boolean;
    examTitle?: string;
  }): Promise<{ active: boolean }>;
  exportPdf(options?: {
    suggestedFileName?: string;
  }): Promise<DesktopExportPdfResult>;
  checkForUpdates(): Promise<{ status: string; message?: string }>;
  installUpdate(): Promise<void>;
  onUpdateStatus(callback: (payload: DesktopUpdateStatusPayload) => void): () => void;
  openExternal(url: string): Promise<boolean>;
  retryLoad(): Promise<void>;
}

declare global {
  interface Window {
    medhaviDesktop?: MedhaviDesktopBridge;
  }
}

export function getDesktopBridge(): MedhaviDesktopBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = window.medhaviDesktop;
  return bridge && bridge.isDesktop === true ? bridge : null;
}

export function isElectronDesktop(): boolean {
  return getDesktopBridge() !== null;
}

export async function setDesktopExamFocus(
  active: boolean,
  examTitle?: string
): Promise<boolean> {
  const bridge = getDesktopBridge();
  if (!bridge) return false;
  try {
    const res = await bridge.setExamFocusMode({ active, examTitle });
    return Boolean(res.active);
  } catch {
    return false;
  }
}

export async function exportPageToPdf(
  suggestedFileName?: string
): Promise<DesktopExportPdfResult> {
  const bridge = getDesktopBridge();
  if (bridge) {
    return bridge.exportPdf({ suggestedFileName });
  }
  if (typeof window !== "undefined" && typeof window.print === "function") {
    window.print();
    return { saved: true };
  }
  return { saved: false, error: "PDF export is unavailable in this environment." };
}

export interface ValidatedDesktopAuthParams {
  valid: boolean;
  port?: number;
  state?: string;
  error?: string;
}

const STATE_HEX_REGEX = /^[a-f0-9]{32,128}$/i;

/**
 * Validates query parameters passed from Medhavi Desktop to /desktop-auth.
 */
export function validateDesktopAuthParams(
  portRaw: string | null | undefined,
  stateRaw: string | null | undefined
): ValidatedDesktopAuthParams {
  const portNum = Number(portRaw);
  if (
    !portRaw ||
    !Number.isInteger(portNum) ||
    portNum < 1024 ||
    portNum > 65535
  ) {
    return {
      valid: false,
      error: "Invalid desktop callback port. Please start Google sign-in from Medhavi Desktop.",
    };
  }

  const cleanState = (stateRaw || "").trim();
  if (!STATE_HEX_REGEX.test(cleanState)) {
    return {
      valid: false,
      error: "Invalid authentication security token. Please try again from Medhavi Desktop.",
    };
  }

  return {
    valid: true,
    port: portNum,
    state: cleanState,
  };
}
