import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useUnsavedGuard } from './use-unsaved-guard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Page({ dirty }: { dirty: boolean }) {
  useUnsavedGuard(dirty);
  return (
    <div>
      <a href="/admin/exams" id="inside">Back</a>
      <a href="/admin/exams" id="new-tab" target="_blank">Open</a>
      <a href="https://example.org/" id="outside">Away</a>
    </div>
  );
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function render(dirty: boolean) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<Page dirty={dirty} />));
}

/** Clicks a link and reports whether the guard stopped it. jsdom cannot navigate, so the test stops it afterwards. */
function click(id: string) {
  // When the guard blocks a click it also stops it travelling further, so `record` never runs.
  let reached = false;
  let prevented = false;
  const record = (event: Event) => { reached = true; prevented = event.defaultPrevented; event.preventDefault(); };
  document.addEventListener('click', record); // bubble phase: after the guard's capture listener
  document.getElementById(id)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  document.removeEventListener('click', record);
  return { defaultPrevented: !reached || prevented };
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  vi.restoreAllMocks();
});

describe('useUnsavedGuard', () => {
  it('asks before leaving through an app link, and stays when the answer is no', () => {
    render(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(click('inside').defaultPrevented).toBe(true);
    expect(confirm).toHaveBeenCalledOnce();

    confirm.mockReturnValue(true);
    expect(click('inside').defaultPrevented).toBe(false);
  });

  it('leaves new-tab and other-site links to the browser', () => {
    render(true);
    const confirm = vi.spyOn(window, 'confirm');
    click('new-tab');
    click('outside');
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks the browser to warn on reload or close only while there are changes', () => {
    render(true);
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('does nothing when nothing changed', () => {
    render(false);
    const confirm = vi.spyOn(window, 'confirm');
    expect(click('inside').defaultPrevented).toBe(false);
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });
});
