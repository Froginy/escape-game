import Image from "next/image";

export function Timer({ time }: { time: string }) {
  return (
    <div
      role="timer"
      className="panel-glass flex items-center gap-3 py-2.5 pr-6 pl-5 font-display text-[34px] leading-tight font-semibold tracking-[0.08em]"
    >
      <Image src="/ui/hourglass.svg" alt="" width={24} height={24} />
      {time}
    </div>
  );
}
