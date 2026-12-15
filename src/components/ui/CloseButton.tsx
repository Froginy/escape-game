import Image from "next/image";

export function CloseButton({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Fermer"
      className={`panel cursor-pointer p-3 hover:bg-moss ${className}`}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-gold">
        <Image src="/ui/close.svg" alt="" width={20} height={20} />
      </span>
    </button>
  );
}
