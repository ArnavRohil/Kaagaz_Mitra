import { useI18n } from "@/i18n";
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface CollapsibleProps {
  /** Visible label of the toggle button. */
  label: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  buttonClassName?: string;
}

/**
 * Accessible disclosure: a real <button> with aria-expanded/aria-controls.
 * The panel animates its height with a grid-rows transition (no JS
 * measuring) and is `inert` while closed so hidden links can't be focused.
 * Animation is disabled for users who prefer reduced motion.
 */
function Collapsible({
  label,
  children,
  defaultOpen = false,
  className,
  buttonClassName,
}: CollapsibleProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-md text-left text-base font-semibold text-primary",
          "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "hover:underline underline-offset-4",
          buttonClassName,
        )}
      >
        <ChevronDown
          className={cn(
            "size-5 shrink-0 transition-transform duration-300 motion-reduce:transition-none",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
        {typeof label === "string" ? t(label) : label}
      </button>
      <div
        id={panelId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="pt-2">{children}</div>
        </div>
      </div>
    </div>
  );
}

export { Collapsible };
