import { SearchIcon } from "lucide-react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { field, inkButton } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

/** The button beside a page's search that makes something new. */
export const createButton = cn(
  inkButton,
  "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium [&_svg]:size-3.5",
);

/** A page's title and description, with its search and actions on the right. */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[22px] leading-tight font-medium tracking-normal">
          {title}
        </h1>
        <p className="text-muted-foreground text-[13.5px]">{description}</p>
      </div>
      {children && (
        <div className="flex w-full items-center gap-2 sm:w-auto">
          {children}
        </div>
      )}
    </div>
  );
}

/** The round search field of a page header. */
export function PageSearch({
  value,
  onValueChange,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <label
      className={cn(
        field,
        "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 sm:w-60 sm:flex-none",
        className,
      )}
    >
      <SearchIcon
        aria-hidden
        className="text-muted-foreground size-3.5 shrink-0"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-label={props.placeholder}
        className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
        {...props}
      />
    </label>
  );
}
