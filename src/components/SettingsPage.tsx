/** Settings: position, hide everything again, move state between devices. */
import { useState } from 'preact/hooks';
import { Check, Copy, EyeOff, Smartphone } from 'lucide-preact';
import { getData } from '../lib/data';
import { readingLabel } from '../lib/spoilers';
import { exportCode, hideAll, importCode, setPos, storageAvailable, useReader } from '../lib/store';
import { Picker } from './Picker';

export default function SettingsPage() {
  const ds = getData();
  const s = useReader();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const mine = exportCode();

  return (
    <div class="settings">
      <h1 class="page-h">Settings</h1>
      {!storageAvailable() && <p class="warn">This browser is blocking storage, so your place will be forgotten when you close the tab.</p>}

      <section class="panel">
        <h2 class="sec-h">You are reading</h2>
        <p class="big-pos">{readingLabel(ds.books, s.pos)}</p>
        <Picker books={ds.books} initial={s.pos} onPick={setPos} title="Change it" />
      </section>

      <section class="panel">
        <h2 class="sec-h">
          <EyeOff size={16} aria-hidden={true} /> Hide everything again
        </h2>
        <p class="muted">Re-hides every spoiler you revealed ({s.revealed.length}). Your position stays.</p>
        {confirm ? (
          <div class="row">
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                hideAll();
                setConfirm(false);
              }}
            >
              Yes, hide them
            </button>
            <button type="button" class="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" class="btn" onClick={() => setConfirm(true)} disabled={s.revealed.length === 0 && s.recent.length === 0}>
            Hide everything again
          </button>
        )}
      </section>

      <section class="panel">
        <h2 class="sec-h">
          <Smartphone size={16} aria-hidden={true} /> Phone ⇄ laptop
        </h2>
        <p class="muted">Copy this code on one device, paste it on the other.</p>
        <div class="code-row">
          <code class="code" data-testid="export-code">
            {mine}
          </code>
          <button
            type="button"
            class="btn btn-icon"
            aria-label="Copy code"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(mine);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {
                /* clipboard blocked: the code is selectable */
              }
            }}
          >
            {copied ? <Check size={18} aria-hidden={true} /> : <Copy size={18} aria-hidden={true} />}
          </button>
        </div>
        <form
          class="row"
          onSubmit={(e) => {
            e.preventDefault();
            const ok = importCode(code);
            setMsg(ok ? { ok, text: 'Loaded.' } : { ok, text: 'That code did not work.' });
            if (ok) setCode('');
          }}
        >
          <input class="input" placeholder="Paste a code" aria-label="Paste a code" value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
          <button type="submit" class="btn" disabled={!code.trim()}>
            Load
          </button>
        </form>
        {msg && <p class={msg.ok ? 'ok' : 'warn'}>{msg.text}</p>}
      </section>
    </div>
  );
}
