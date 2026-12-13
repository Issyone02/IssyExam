import { Hint } from "@/components/ui/hint";
import { TiltCard } from "@/components/effects/tilt-card";


const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function lagosKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function dayKeyOf(iso: string) {
  return lagosKey(new Date(iso));
}

export function StreakCard({ activeDays }: { activeDays: string[] }) {
  const active = new Set(activeDays);
  const today = lagosKey(new Date());

  // Civil date of "now" in Lagos, treated as UTC for simple day arithmetic.
  const [y, m, d] = today.split("-").map(Number);
  const civil = new Date(Date.UTC(y, m - 1, d));
  const monday = new Date(civil);
  monday.setUTCDate(civil.getUTCDate() - ((civil.getUTCDay() + 6) % 7));

  const week: string[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + i);
    week.push(day.toISOString().slice(0, 10));
  }

  // Count back from today, or from yesterday if today is still quiet.
  let cursor = active.has(today) ? civil : new Date(civil.getTime() - 86_400_000);
  let streak = 0;
  while (active.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }

  const message = active.has(today)
    ? "You showed up today. Come back tomorrow to keep it going."
    : streak > 0
      ? "Upload or practise today to keep your streak alive."
      : "Upload material or generate a test today to start your first streak.";

  return (
    <TiltCard className="min-w-0 overflow-hidden rounded-3xl bg-white ring-1 ring-black/5">
    <div className="p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
      Study streak
      <Hint text="Days in a row you uploaded material or generated a test, counted in Lagos time. Miss a day and it resets." />
      </h2>
        <p className="text-2xl font-extrabold text-ink">
          {streak}
          <span className="ml-1 text-sm font-semibold text-slate-500">
            {streak === 1 ? "day" : "days"}
          </span>
        </p>
      </div>
      <div className="mt-4 flex min-w-0 gap-1 sm:gap-2">
        {week.map((key, i) => {
          const done = active.has(key);
          const isToday = key === today;
          return (
            <div key={key} className="flex min-w-0 flex-1 flex-col items-center gap-1 sm:gap-1.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                  done
                    ? "bg-lime text-ink ring-2 ring-ink"
                    : isToday
                      ? "bg-white text-slate-400 ring-2 ring-brand-indigo"
                      : "bg-slate-100 text-slate-300"
                }`}
              >
                {done && (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" stroke="currentColor" strokeWidth="3">
                    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="text-[10px] font-semibold text-slate-500">{DAY_LETTERS[i]}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-slate-600">{message}</p>
    </div>
    </TiltCard>
  );
}