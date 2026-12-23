"use client";
import { useState } from "react";
export function MerchantChoiceList({
  name,
  label,
  initial = "",
  choices,
  searchLabel,
  maxSelections,
}: {
  name: string;
  label: string;
  initial?: string;
  choices: { value: string; label: string; disabled?: boolean }[];
  searchLabel?: string;
  maxSelections?: number;
}) {
  const [selected, setSelected] = useState(initial.split(",").filter(Boolean));
  const [query, setQuery] = useState("");
  return (
    <fieldset className="m-choice-list">
      <legend>{label}</legend>
      <input type="hidden" name={name} value={selected.join(",")} />
      {searchLabel && (
        <label>
          {searchLabel}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      <div className="m-choice-options">
        {choices
          .filter((c) =>
            c.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
          )
          .map((c) => (
            <label key={c.value} className="m-check">
              <input
                type="checkbox"
                checked={selected.includes(c.value)}
                disabled={
                  c.disabled ||
                  Boolean(
                    maxSelections &&
                    selected.length >= maxSelections &&
                    !selected.includes(c.value),
                  )
                }
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, c.value]
                      : selected.filter((v) => v !== c.value),
                  )
                }
              />
              {c.label}
            </label>
          ))}
      </div>
    </fieldset>
  );
}
