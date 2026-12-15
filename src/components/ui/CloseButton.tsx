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
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-full bg-gold font-display text-[22px] font-bold text-night"
      >
        X
      </span>
    </button>
  );
}
