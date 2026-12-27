import {
  useId,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { isBlank, removeItem, type ListKey, type Meeting } from "./meeting";
import type { Update } from "./useMeeting";

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "time" | "number";
  placeholder?: string;
}

export function Field({ label, value, onChange, type = "text", placeholder }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        {...(type === "number" ? { min: 1, inputMode: "numeric" } : {})}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

interface TextProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hideLabel?: boolean;
  className?: string;
  /** 一覧の中の入力欄。Enter で次の行へ移る（改行は Shift + Enter） */
  enterToNext?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}

/** 入力した量に合わせて高さが伸びる入力欄 */
export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  hideLabel,
  className,
  enterToNext,
  inputRef,
}: TextProps) {
  const id = useId();
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = inputRef ?? ownRef;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () => {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    };
    fit();
    // 幅が変わると折り返しも変わる
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      fit();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, value]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 日本語の変換を確定する Enter では移らない（keyCode 229 は Safari 向け）
    if (!enterToNext || event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    const row = event.currentTarget.closest("li");
    row?.nextElementSibling?.querySelector<HTMLElement>("textarea, input")?.focus();
  };

  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id} className={hideLabel ? "visually-hidden" : undefined}>
        {label}
      </label>
      <textarea
        id={id}
        ref={ref}
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

interface RowsProps<K extends ListKey> {
  listKey: K;
  name: string;
  meeting: Meeting;
  update: Update;
  children: (
    item: Meeting[K][number],
    set: (patch: Partial<Meeting[K][number]>) => void,
  ) => ReactNode;
}

/** 入力欄の一覧。最後の行はいつも空で、書き込むと次の空行が増える */
export function Rows<K extends ListKey>({
  listKey,
  name,
  meeting,
  update,
  children,
}: RowsProps<K>) {
  const items = meeting[listKey] as Meeting[K][number][];
  return (
    <ol className="rows">
      {items.map((item) => (
        <li key={item.id} className={isBlank(item) ? "row blank" : "row"}>
          <div className="row-fields">
            {children(item, (patch) =>
              update((m) => ({
                ...m,
                [listKey]: (m[listKey] as Meeting[K][number][]).map((other) =>
                  other.id === item.id ? { ...other, ...patch } : other,
                ),
              })),
            )}
          </div>
          <button
            type="button"
            className="remove"
            disabled={isBlank(item)}
            aria-label={`この${name}を消す`}
            title="消す"
            onClick={() => {
              const memo = "memo" in item && item.memo.trim();
              if (memo && !window.confirm("この議題のメモも消えます。消しますか？")) return;
              update((m) => removeItem(m, listKey, item.id, Date.now()));
            }}
          >
            ×
          </button>
        </li>
      ))}
    </ol>
  );
}
