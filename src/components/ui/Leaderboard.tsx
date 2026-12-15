import Image from "next/image";

// shortcut: mockup times without team names, replace once scores are stored
const TIMES = ["18:42", "21:05", "23:17", "24:50", "26:03"];

export function Leaderboard() {
  return (
    <section
      aria-label="Classement"
      className="panel relative flex w-full max-w-[560px] flex-col items-center gap-4 px-4 py-7 sm:px-8"
    >
      <Image src="/ui/trophy.svg" alt="" width={44} height={44} />
      <ol className="w-full font-display font-semibold">
        {TIMES.map((time, index) => {
          const podium = index < 3;
          return (
            <li
              key={time}
              className={`flex items-center gap-5 border-gold/20 px-4 not-last:border-b ${
                podium ? "h-[60px] text-[26px]" : "h-[52px] text-[22px]"
              } ${index === 0 ? "rounded-lg bg-gold/20" : ""}`}
            >
              <span className={`w-12 ${podium ? "text-gold" : "text-gold/70"}`}>
                0{index + 1}
              </span>
              <span
                aria-hidden="true"
                className={`flex-1 rounded-md ${podium ? "h-3 bg-gold/45" : "h-2.5 bg-gold/25"}`}
              />
              <span className={podium ? "" : "text-cream/80"}>{time}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
