import { AlertCircle, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="content-header">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function LoadingState() {
  return (
    <div className="page-state" aria-live="polite">
      <span className="spinner" />
      <p>Đang tải dữ liệu an toàn...</p>
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="page-state error">
      <AlertCircle size={25} />
      <h3>Không thể tải nội dung</h3>
      <p>{message}</p>
      {retry && (
        <button className="secondary-button" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-state">
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Modal({
  title,
  children,
  close,
  error = "",
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  error?: string;
}) {
  const modalRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const onEscape = useEffectEvent(close);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;
    const focusable = () => [
      ...(modal?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]",
      ) ?? []),
    ];
    focusable()[0]?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onEscape();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1)!;
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header>
          <h2 id={titleId}>{title}</h2>
          <button onClick={close} aria-label="Đóng hộp thoại">
            <X size={20} />
          </button>
        </header>
        {error && (
          <div className="modal-error" role="alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}
        {children}
      </section>
    </div>
  );
}
export function Pagination({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div className="pagination">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
        <ChevronLeft size={16} />
        Trang trước
      </button>
      <span>
        Trang {page}/{pages}
      </span>
      <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
        Trang sau
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn" | "danger";
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Notice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  return message ? (
    <div
      className={`notice${error ? " notice-error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {message}
    </div>
  ) : null;
}
