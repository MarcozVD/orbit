import type { ComponentProps, ElementType, ReactNode } from "react";
import { PlusIcon } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * Contact Card from 21st.dev (sshahaider/contact-card, id 5689), see `CREDITS.md`. Same structure as
 * the original: corner crosses, title and text, a grid of labelled facts and a side section for a
 * form. Adapted to Orbit: Mono tokens and relief instead of `shadow`, sizes for an app (not a page).
 */
export interface ContactInfoProps extends ComponentProps<"div"> {
  icon: ElementType;
  label: string;
  value: ReactNode;
}

export interface ContactCardProps extends Omit<ComponentProps<"div">, "title"> {
  title: ReactNode;
  description?: ReactNode;
  contactInfo?: ContactInfoProps[];
  formSectionClassName?: string;
}

export function ContactCard({ title, description, contactInfo, className, formSectionClassName, children, ...props }: ContactCardProps) {
  return (
    <div className={cn("relative grid h-full w-full rounded-card border border-border bg-surface-2 relief md:grid-cols-2 lg:grid-cols-3", className)} {...props}>
      <PlusIcon className="absolute -left-2.5 -top-2.5 size-5 text-muted-foreground" aria-hidden />
      <PlusIcon className="absolute -right-2.5 -top-2.5 size-5 text-muted-foreground" aria-hidden />
      <PlusIcon className="absolute -bottom-2.5 -left-2.5 size-5 text-muted-foreground" aria-hidden />
      <PlusIcon className="absolute -bottom-2.5 -right-2.5 size-5 text-muted-foreground" aria-hidden />
      <div className="flex flex-col justify-between lg:col-span-2">
        <div className="relative h-full space-y-3 p-6">
          <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.015em]">{title}</h2>
          {description ? <p className="max-w-xl text-[13px] leading-relaxed text-muted-foreground">{description}</p> : null}
          <div className="grid gap-2 pt-2 md:grid-cols-2">
            {contactInfo?.map((info, index) => <ContactInfo key={index} {...info} />)}
          </div>
        </div>
      </div>
      <div className={cn("flex h-full w-full items-start border-t border-border bg-surface p-5 md:col-span-1 md:border-l md:border-t-0 md:rounded-r-[var(--radius-card)]", formSectionClassName)}>{children}</div>
    </div>
  );
}

function ContactInfo({ icon: Icon, label, value, className, ...props }: ContactInfoProps) {
  return (
    <div className={cn("flex items-start gap-3 py-2", className)} {...props}>
      <div className="rounded-control border border-border bg-surface p-2.5 text-muted-foreground relief">
        <Icon className="size-4" strokeWidth={1.5} />
      </div>
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{label}</p>
        <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{value}</div>
      </div>
    </div>
  );
}
