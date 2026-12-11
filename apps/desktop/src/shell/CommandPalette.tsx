import { useEffect, useMemo, useState } from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@orbit/ui";
import { t } from "../i18n.ts";
import { filterCommands, type Command as PaletteCommand } from "../lib/palette.ts";

/** Ctrl+K: type to go to a view or do something. shadcn's Command (cmdk) does the keyboard; Orbit's `filterCommands` ranks. */
export function CommandPalette({ open, onClose, commands, onRun }: { open: boolean; onClose: () => void; commands: PaletteCommand[]; onRun: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => filterCommands(commands, query), [commands, query]);
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  const run = (c: PaletteCommand) => {
    onClose();
    onRun(c.id);
  };
  const groups = [...new Set(shown.map((c) => c.group))];
  return (
    <CommandDialog open={open} onOpenChange={(o: boolean) => !o && onClose()} title={t("palette.title")} description={t("top.search")}>
      <Command shouldFilter={false}>
        <CommandInput value={query} onValueChange={setQuery} placeholder={t("top.search")} aria-label={t("palette.title")} />
        <CommandList>
          {shown.length === 0 ? <CommandEmpty>{t("palette.empty")}</CommandEmpty> : null}
          {groups.map((g) => (
            <CommandGroup key={g} heading={g}>
              {shown.filter((c) => c.group === g).map((c) => (
                <CommandItem key={c.id} value={c.id} onSelect={() => run(c)}>
                  {c.title}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
