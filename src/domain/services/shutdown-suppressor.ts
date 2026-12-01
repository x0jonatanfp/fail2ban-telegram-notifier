export const SHUTDOWN_MARKERS = [
  "Shutdown in progress",
  "Stopping all jails",
] as const;

export const STARTUP_MARKERS = ["Starting Fail2ban"] as const;

export type SuppressorMarker = "shutdown" | "startup";

export class ShutdownSuppressor {
  private suppressing = false;

  observeMarker(line: string): SuppressorMarker | null {
    if (SHUTDOWN_MARKERS.some((marker) => line.includes(marker))) {
      this.suppressing = true;
      return "shutdown";
    }
    if (STARTUP_MARKERS.some((marker) => line.includes(marker))) {
      this.suppressing = false;
      return "startup";
    }
    return null;
  }

  reactivate(): void {
    this.suppressing = false;
  }

  isSuppressing(): boolean {
    return this.suppressing;
  }
}
