import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function RecapDialog({
  label,
  icon,
  children,
  className,
  title = label,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          const dialog = ref.current!;
          dialog.showModal();
          dialog.scrollTop = 0;
        }}
      >
        {icon}
        {label}
      </button>
      <dialog
        ref={ref}
        className="recap-dialog"
        aria-label={title}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
      >
        <section>
          <header>
            <h3>
              <span aria-hidden>{icon}</span>
              {title}
            </h3>
            <button aria-label="Close" onClick={() => ref.current?.close()}>
              <X size={21} />
            </button>
          </header>
          {children}
        </section>
      </dialog>
    </>
  );
}
