import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { LuCheck } from "react-icons/lu";
import type { Group } from "./api.ts";

const NO_GROUP = { id: null, name: "No group" };
const MENU_HEIGHT = 280;

export function GroupSelect({ id, groups, value, onChange }: {
  id: string;
  groups: Pick<Group, "id" | "name">[];
  value: string | null;
  onChange?: (groupId: string | null) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const [placement, setPlacement] = useState<CSSProperties>();
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const open = query !== null;
  const options = [NO_GROUP, ...groups];
  const selected = options.findIndex((group) => group.id === value);
  const search = query?.trim().toLocaleLowerCase() ?? "";
  const matches = search ? options.filter((group) => group.name.toLocaleLowerCase().includes(search)) : options;
  const active = Math.min(highlighted, matches.length - 1);
  const activeId = open && active >= 0 && placement ? `${listId}-${active}` : undefined;

  useLayoutEffect(() => {
    if (!open) {
      if (document.activeElement === inputRef.current) inputRef.current?.select();
      return;
    }

    // The field is near the sticky Save button in a scrolling modal. Keep
    // the menu in the visible viewport, including when a mobile keyboard opens.
    const viewport = window.visualViewport;
    function place() {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      const gap = 4;
      const margin = 8;
      const above = rect.top - viewportTop - gap - margin;
      const below = viewportBottom - rect.bottom - gap - margin;
      const opensAbove = below < MENU_HEIGHT && above > below;

      setPlacement({
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(0, Math.min(MENU_HEIGHT, opensAbove ? above : below)),
        ...(opensAbove ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
      });
    }

    function onScroll(event: Event) {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      place();
    }

    place();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function openMenu() {
    if (open) return;
    setQuery("");
    setHighlighted(Math.max(0, selected));
  }

  function select(groupId: string | null) {
    setQuery(null);
    if (groupId !== value) onChange?.(groupId);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) openMenu();
      else setHighlighted(Math.max(0, Math.min(matches.length - 1, active + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!open) openMenu();
      else if (matches[active]) select(matches[active].id);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setQuery(null);
    }
  }

  return (
    <div className="group-select">
      <input
        id={id}
        ref={inputRef}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open && placement ? listId : undefined}
        aria-activedescendant={activeId}
        disabled={!onChange}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Search groups…"
        value={query ?? options[selected]?.name ?? "Unknown group"}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlighted(0);
        }}
        onFocus={openMenu}
        onClick={openMenu}
        onBlur={() => setQuery(null)}
        onKeyDown={onKeyDown}
      />
      <span className="group-select-caret" aria-hidden="true">▾</span>

      {open && placement && (
        <div ref={menuRef} className="group-select-menu" style={placement}>
          <ul id={listId} role="listbox" aria-label="Groups" className="group-select-list" onMouseDown={(event) => event.preventDefault()}>
            {matches.map((group, index) => (
              <li
                key={group.id ?? ""}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={group.id === value}
                className={`group-select-option${index === active ? " highlighted" : ""}`}
                onClick={(event) => {
                  select(group.id);
                  if (event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === "touch") {
                    inputRef.current?.blur();
                  }
                }}
              >
                <span>{group.name}</span>
                {group.id === value && <LuCheck size={16} aria-hidden="true" />}
              </li>
            ))}
          </ul>
          {matches.length === 0 && <span className="group-select-empty" role="status">No matching groups</span>}
        </div>
      )}
    </div>
  );
}
