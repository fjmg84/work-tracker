import { useState } from "react";
import dayjs from "dayjs";
import type { DateRange } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const FORMAT = "YYYY-MM-DD";

interface DateRangePickerProps {
  /** Fechas en formato YYYY-MM-DD. */
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
}

const PRESETS: { label: string; range: () => [dayjs.Dayjs, dayjs.Dayjs] }[] = [
  {
    label: "Esta semana",
    range: () => {
      const start = dayjs().subtract(dayjs().day(), "day");
      return [start, start.add(6, "day")];
    },
  },
  { label: "Últimos 7 días", range: () => [dayjs().subtract(6, "day"), dayjs()] },
  { label: "Este mes", range: () => [dayjs().startOf("month"), dayjs().endOf("month")] },
  {
    label: "Mes anterior",
    range: () => {
      const prev = dayjs().subtract(1, "month");
      return [prev.startOf("month"), prev.endOf("month")];
    },
  },
  { label: "Últimos 30 días", range: () => [dayjs().subtract(29, "day"), dayjs()] },
];

const toRange = (from: string, to: string): DateRange => ({
  from: dayjs(from).toDate(),
  to: dayjs(to).toDate(),
});

const label = (d: Date) =>
  d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });

/**
 * Selector de rango: el borrador vive en el popover y solo se aplica al
 * confirmar, para no lanzar consultas a GitHub con cada clic.
 */
export default function DateRangePicker({ from, to, onApply }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(() => toRange(from, to));

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(toRange(from, to));
    setOpen(next);
  };

  const apply = (range: DateRange | undefined) => {
    if (!range?.from) return;
    const end = range.to ?? range.from;
    onApply(dayjs(range.from).format(FORMAT), dayjs(end).format(FORMAT));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="justify-start font-normal">
          <CalendarIcon />
          {label(dayjs(from).toDate())} – {label(dayjs(to).toDate())}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <div className="flex flex-col sm:flex-row">
          <div className="flex flex-row flex-wrap gap-1 border-b p-3 sm:w-40 sm:flex-col sm:border-r sm:border-b-0">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                variant="ghost"
                size="sm"
                className="justify-start"
                onClick={() => {
                  const [s, e] = p.range();
                  apply({ from: s.toDate(), to: e.toDate() });
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
          <div>
            <Calendar
              mode="range"
              locale={es}
              numberOfMonths={2}
              defaultMonth={draft?.from}
              selected={draft}
              onSelect={setDraft}
            />
            <Separator />
            <div className="flex items-center justify-end gap-2 p-3">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button size="sm" onClick={() => apply(draft)} disabled={!draft?.from}>
                Aplicar
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
