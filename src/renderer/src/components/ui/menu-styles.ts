/**
 * Shared visual recipe for menu surfaces (ported from BoardUI's
 * `base/dropdown/menu-styles`).
 *
 * Select and Dropdown keep their distinct React Aria semantics (single-value
 * listbox vs. action menu) while consuming the same panel, motion and row
 * treatments from here. BoardUI's own tokens (`background-primary-default`,
 * `text-text-primary`, `shadow-dropdown`, …) are mapped onto this app's
 * semantic tokens so every named theme and both modes keep working.
 */

export const MENU_POPOVER_SURFACE = [
  // Above the modal layer, so a menu opened inside a dialog renders over it.
  "z-[110] max-w-[calc(100vw-32px)] overflow-y-auto",
  "rounded-2xl border border-popover-border bg-menu p-2.5 shadow-[var(--shadow-pop)]",
  "transition duration-150 ease-out",
  "data-[entering]:opacity-0 data-[entering]:scale-95",
  "data-[exiting]:opacity-0 data-[exiting]:scale-95",
  "data-[placement=bottom]:origin-top-left rtl:data-[placement=bottom]:origin-top-right data-[placement=top]:origin-bottom-left rtl:data-[placement=top]:origin-bottom-right",
  "data-[placement=left]:origin-right data-[placement=right]:origin-left",
].join(" ");

export const MENU_POPOVER_WIDTH = "w-[266px]";

/**
 * BoardUI's compact menu: a 14px panel at 4px padding over px-2 py-1.5 rows.
 * Layered over `MENU_POPOVER_SURFACE` and `MENU_ITEM`; the rows' 10px radius
 * sits concentric 4px inside the panel's 14px.
 */
export const MENU_POPOVER_COMPACT = "rounded-[14px] p-1";

export const MENU_ITEM_COMPACT = "px-2 py-1.5";

/** `DropdownDivider` bleeds through the default p-2.5 panel; in the compact
 *  panel it bleeds through p-1 and sits in the rows' 4px gap on each side. */
export const MENU_DIVIDER_COMPACT = "-mx-1 my-0";

export const MENU_ITEMS_CONTAINER = "flex w-full flex-col gap-1 outline-none";

export const MENU_ITEM = [
  "flex w-full cursor-pointer items-center gap-2 rounded-md p-2 text-start",
  "text-ui-base text-foreground outline-none transition-colors",
].join(" ");

export const MENU_ITEM_ACTIVE = "bg-hover";

export const MENU_ITEM_INTERACTIVE = "hover:bg-hover focus-visible:bg-hover";
