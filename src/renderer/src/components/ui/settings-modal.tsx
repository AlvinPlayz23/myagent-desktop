"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Cancel01 } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Settings modal shell (ported from BoardUI's
 * `application/settings/settings-modal`).
 *
 * BoardUI ships its own General / Profile / Storage / Tools pages; those are
 * demo content, so this port keeps only the shell and takes the rail and the
 * page as props — the app's own settings sections, search and provider manager
 * render inside it unchanged.
 *
 * Shell (based on BoardUI's Figma source, re-sized for this app):
 *   backdrop  a themed scrim (`--overlay`).
 *   panel     min(1180×760, viewport minus 64px), the page surface, pop shadow.
 *   rail      208px desktop / 56px compact, tinted surface, 1px end border,
 *             p 8 — compact group labels and rows with 15px icons, the selected
 *             row on the selected surface.
 *   content   px 6, an optional fixed title row, then the page scrolling under a
 *             progressive top fade, with the close control pinned top-right.
 *
 * Open/close: the panel fades over 300ms, the backdrop cross-fades, and the
 * modal unmounts after the exit transition finishes. No scale or animated blur:
 * resizing a panel this large makes the close look like it pops away.
 */

export interface SettingsModalProps {
  /** Controlled open state, owned by the host page, sidebar, or menu. */
  isOpen: boolean;
  /** Called by the backdrop, close button, and Escape key. */
  onClose: () => void;
  /**
   * The page's title in the content header. Omit it when the page carries its
   * own header (this app's settings pages do) so the two do not duplicate.
   */
  title?: string;
  /** The navigation rail's content (groups, search). */
  rail: ReactNode;
  /** The page itself; it scrolls inside the content pane. */
  children: ReactNode;
  className?: string;
  /** Classes on the scrolling content column, e.g. to drop its padding. */
  contentClassName?: string;
}

export function SettingsModal({
  isOpen,
  onClose,
  title,
  rail,
  children,
  className,
  contentClassName,
}: SettingsModalProps) {
  // Mount/visible two-phase state so both the enter and the exit play the full
  // fade before the DOM goes away.
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [contentScrolled, setContentScrolled] = useState(false);

  // Hosts that mount this modal only while it is open (this app's Settings
  // view) unmount it the moment they close it, which would cut the exit
  // transition off. Play the exit here first, then hand control back.
  const requestClose = () => {
    setVisible(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    // Wait a beat past the 300ms transition so the final frame paints before
    // the host unmounts the modal.
    closeTimer.current = setTimeout(onClose, 340);
  };

  useEffect(() => {
    if (isOpen) {
      if (unmountTimer.current) clearTimeout(unmountTimer.current);
      setMounted(true);
      // Double rAF: the panel must commit its hidden state before the
      // transition to visible starts, or the browser skips the animation.
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    } else {
      setVisible(false);
      unmountTimer.current = setTimeout(() => setMounted(false), 320);
    }
    return () => {
      if (unmountTimer.current) clearTimeout(unmountTimer.current);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [isOpen]);

  // Escape closes.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        requestClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Move focus into the dialog once per open. Keep this separate from the
  // Escape listener: the listener re-registers whenever `onClose` changes,
  // and focusing here on every render would steal focus from the search box
  // after each keystroke. `mounted` ensures the panel exists before focusing.
  useEffect(() => {
    if (!isOpen || !mounted) return;
    panelRef.current?.focus();
  }, [isOpen, mounted]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="presentation">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close settings"
        tabIndex={-1}
        onClick={requestClose}
        className={cn(
          "absolute inset-0 cursor-default bg-overlay transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0",
        )}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        className={cn(
          "relative flex h-[min(760px,calc(100dvh-64px))] w-[min(1180px,calc(100vw-64px))]",
          // overflow-CLIP, not hidden: hidden boxes are still programmatically
          // scrollable, so focusing a control clipped by the inner scroller made
          // the browser scroll-reveal it through the panel too.
          "settings-panel overflow-clip rounded-xl border border-border bg-background text-foreground shadow-[var(--shadow-pop)] outline-none",
          "transition-opacity duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          visible ? "opacity-100" : "opacity-0",
          className,
        )}
      >
        {/* Nav rail — the same group/item recipe as the app's menus. */}
        <div className="settings-rail flex w-14 shrink-0 flex-col gap-2 overflow-y-auto border-e border-border bg-shell p-2 sm:w-52">
          <div className="flex h-7 shrink-0 items-center pl-2">
            <h2 className="hidden text-ui-base font-semibold text-foreground sm:block">Settings</h2>
          </div>
          {rail}
        </div>

        {/* Content pane — fixed title row, scrollable page below */}
        <div className="flex min-w-0 flex-1 flex-col">
          {title ? (
            <div className="flex shrink-0 items-center px-6 pb-2 pt-5">
              <h2 className="text-ui-base font-semibold text-foreground">{title}</h2>
            </div>
          ) : null}
          <div className="relative min-h-0 flex-1">
            <div
              className={cn("h-full overflow-y-auto px-6 pb-6", contentClassName)}
              onScroll={(event) => setContentScrolled(event.currentTarget.scrollTop > 0)}
            >
              {children}
            </div>
            {/* Progressive top fade — eases in once the page is scrolled so
                content dissolves under the title row instead of hard-cutting. */}
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 h-8 bg-linear-to-b from-background to-transparent",
                "transition-opacity duration-200 ease-out",
                contentScrolled ? "opacity-100" : "opacity-0",
              )}
            />
            <button
              type="button"
              aria-label="Close settings"
              onClick={requestClose}
              className="absolute right-4 top-4 z-20 grid size-7 cursor-pointer place-items-center rounded-md text-foreground-subtle outline-none transition-colors duration-150 ease hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Cancel01 aria-hidden size={12} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
