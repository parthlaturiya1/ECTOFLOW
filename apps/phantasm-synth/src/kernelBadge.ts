// Kernel badge: footer line + "kernel chips". Plain DOM, one file, no other imports than the core.
// Copy this file into another EctoFlow app and call mountKernelBadge(footerParent, chipsParent).
import { KERNEL_INFO, head, type Log } from "@ectoflow/core";

export const KERNEL_CHIPS = ["reconcile", "verify", "replayUntil", "parseLog"] as const;
export type KernelFn = (typeof KERNEL_CHIPS)[number];

/** Footer text. Same wording in every app: powered by @ectoflow/core v0.1.0 · head 1ec4cf74…513493 · 17 events */
export function kernelFooterText(log: Log): string {
  const h = head(log);
  return `powered by ${KERNEL_INFO.name} v${KERNEL_INFO.version} · head ${h.slice(0, 8)}…${h.slice(-6)} · ${log.length} events`;
}

export function mountKernelBadge(footerParent: HTMLElement, chipsParent: HTMLElement) {
  const footer = document.createElement("footer");
  footer.className = "kernel-footer";
  footerParent.append(footer);
  const chips = document.createElement("div");
  chips.className = "kernel-chips";
  chips.setAttribute("aria-label", "Kernel functions this app calls");
  const els = new Map<string, HTMLElement>();
  for (const n of KERNEL_CHIPS) {
    const c = document.createElement("code");
    c.textContent = n;
    els.set(n, c);
    chips.append(c);
  }
  chipsParent.append(chips);
  const timers = new Map<string, number>();
  return {
    /** Light the chip for ~600 ms. Call it whenever the app calls that kernel function. */
    lit(fn: KernelFn) {
      const c = els.get(fn);
      if (!c) return;
      c.classList.add("on");
      clearTimeout(timers.get(fn));
      timers.set(fn, window.setTimeout(() => c.classList.remove("on"), 600));
    },
    /** Wrap a kernel call: runs it, lights the chip. */
    wrap<T>(fn: KernelFn, call: () => T): T {
      this.lit(fn);
      return call();
    },
    footer(log: Log) {
      const t = kernelFooterText(log);
      if (footer.textContent !== t) footer.textContent = t;
    },
  };
}
