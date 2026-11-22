'use client';

import { useState } from 'react';

/**
 * A secret value shown once (a sign-up code or a link) with a copy button.
 * The text stays selectable, for browsers where copying is not allowed.
 */
export function CopyValue({ value, label, large = false }: { value: string; label: string; large?: boolean }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <p className={`break-all rounded-field border-2 border-ink bg-white px-3 py-2 font-mono ${large ? 'text-2xl tracking-wider' : 'text-sm'}`}>{value}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied('yes');
            } catch {
              setCopied('failed');
            }
          }}
          className="piece-press min-h-[44px] bg-white px-4 py-2 text-base font-medium"
        >
          {copied === 'yes' ? 'Copied' : label}
        </button>
        {copied === 'failed' && <span className="text-sm">Copying is blocked here. Select the text and copy it instead.</span>}
      </div>
    </div>
  );
}
