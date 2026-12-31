// The feedback box: a small form drawn over the game (plain HTML, so typing just works)
// that sends what the tester wrote to the owner's Google Form. Settings: src/data/feedback.ts

import Phaser from 'phaser';
import { FEEDBACK } from '../data/feedback';
import { FONT, TITLE_FONT } from './ui';

/** False until the owner's form is filled in: then no feedback button is shown anywhere. */
export const feedbackReady = (): boolean => !!(FEEDBACK.formId && FEEDBACK.entryMessage);

let info: () => string = () => '';
/** Each scene says what is on screen (character, floor...) so it can be sent along with the message. */
export function setFeedbackInfo(fn: () => string): void { info = fn; }

let box: HTMLDivElement | null = null;
export const feedbackOpen = (): boolean => !!box;

const NAME_KEY = 'lls-feedback-name';
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

const STYLE = `
.fb-back{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(5,3,10,.84);font-family:${FONT};color:#fff}
.fb-panel{width:560px;max-width:92vw;box-sizing:border-box;padding:22px 24px;background:#170c2a;border:3px solid #ffd23e;border-radius:14px;box-shadow:0 0 40px #ffd23e44}
.fb-panel h2{margin:0 0 4px;font:400 26px ${TITLE_FONT};color:#ffd23e;letter-spacing:2px}
.fb-panel p{margin:0 0 12px;font-size:13px;color:#c8b8e0}
.fb-panel textarea,.fb-panel input{display:block;width:100%;box-sizing:border-box;margin:0 0 10px;padding:10px;background:#0b0710;color:#fff;border:2px solid #4a3a6a;font:15px ${FONT};outline:none}
.fb-panel textarea{height:170px;resize:none}
.fb-panel textarea:focus,.fb-panel input:focus{border-color:#2ee6d6}
.fb-row{display:flex;gap:12px;align-items:center}
.fb-row span{flex:1;font-size:13px;color:#c8b8e0}
.fb-panel button{padding:10px 22px;background:#2b1d3a;color:#fff;border:2px solid #ffd23e;border-radius:9px;font:bold 16px ${FONT};cursor:pointer}
.fb-panel button:hover:enabled{background:#4a2f66}
.fb-panel button:disabled{border-color:#4a4a5a;color:#777788;cursor:default}
.fb-panel button.fb-quiet{border-color:#4a3a6a}
`;

/** Opens the feedback box. The game's own keys are switched off until it closes. */
export function openFeedback(game: Phaser.Game, onClose?: () => void): void {
  if (box || !feedbackReady()) return;
  const keyboard = game.input.keyboard;
  if (keyboard) keyboard.enabled = false;

  if (!document.getElementById('fb-style')) {
    const st = document.createElement('style');
    st.id = 'fb-style'; st.textContent = STYLE;
    document.head.appendChild(st);
  }
  const el = document.createElement('div');
  el.className = 'fb-back';
  el.innerHTML = `<div class="fb-panel">
    <h2>SEND FEEDBACK</h2>
    <p>What is fun, what is broken, what is confusing? It all helps.</p>
    <textarea maxlength="${FEEDBACK.maxLength}" placeholder="Type here..."></textarea>
    ${FEEDBACK.entryName ? '<input maxlength="60" placeholder="Your name (optional)" />' : ''}
    <div class="fb-row"><span>Esc to close</span><button class="fb-quiet" type="button">CANCEL</button><button class="fb-send" type="button" disabled>SEND</button></div>
  </div>`;
  document.body.appendChild(el);
  box = el;
  const text = el.querySelector('textarea')!;
  const name = el.querySelector('input');
  const note = el.querySelector('span')!;
  const [cancel, send] = Array.from(el.querySelectorAll('button'));
  try { if (name) name.value = localStorage.getItem(NAME_KEY) ?? ''; } catch { /* storage is off: fine */ }

  let closeTimer = 0;
  const close = () => {
    if (box !== el) return;
    window.clearTimeout(closeTimer);
    el.remove();
    box = null;
    if (keyboard) keyboard.enabled = true;
    onClose?.();
  };
  // nothing typed or clicked in the box reaches the game underneath
  for (const type of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel', 'contextmenu']) {
    el.addEventListener(type, (ev) => {
      ev.stopPropagation();
      if (type === 'keydown' && (ev as KeyboardEvent).key === 'Escape') close();
    });
  }
  text.addEventListener('input', () => { send.disabled = !text.value.trim(); });
  cancel.addEventListener('click', close);
  send.addEventListener('click', () => {
    const message = text.value.trim();
    if (!message) return;
    send.disabled = true; cancel.disabled = true; text.disabled = true;
    note.textContent = 'Sending...';
    const fields = new URLSearchParams();
    fields.set(`entry.${FEEDBACK.entryMessage}`, message);
    if (FEEDBACK.entryName && name?.value.trim()) fields.set(`entry.${FEEDBACK.entryName}`, name.value.trim());
    if (FEEDBACK.entryInfo) fields.set(`entry.${FEEDBACK.entryInfo}`, [location.pathname, env.VITE_BUILT, info()].filter(Boolean).join(' | '));
    try { if (name) localStorage.setItem(NAME_KEY, name.value.trim()); } catch { /* storage is off: fine */ }
    // Google does not let another site read its reply, so "it went out without a network error" is all we can know
    fetch(`https://docs.google.com/forms/d/e/${FEEDBACK.formId}/formResponse`, { method: 'POST', mode: 'no-cors', body: fields })
      .then(() => {
        note.textContent = 'Sent. Thank you!';
        note.style.color = '#9aff6a';
        closeTimer = window.setTimeout(close, 1300);
      })
      .catch(() => {
        note.textContent = 'Could not send. Check your internet and try again.';
        note.style.color = '#ff8a8a';
        send.disabled = false; cancel.disabled = false; text.disabled = false;
      });
  });
  text.focus();
}

/** A "FEEDBACK" button for the title and end screens (the pause screen draws its own). Nothing appears until the form is set up. */
export function addFeedbackButton(scene: Phaser.Scene, x: number, y: number): void {
  if (!feedbackReady()) return;
  const w = 150, h = 34;
  const g = scene.add.graphics().setDepth(1000), paint = (hot: boolean) => g.clear().fillStyle(hot ? 0x5a3a8a : 0x33204e, 0.95).fillRoundedRect(x, y, w, h, 9).lineStyle(2.5, 0x2ee6d6, 1).strokeRoundedRect(x, y, w, h, 9);
  paint(false);
  const btn = scene.add.zone(x, y, w, h).setOrigin(0).setDepth(1001).setInteractive({ useHandCursor: true });
  scene.add.text(x + w / 2, y + h / 2, 'FEEDBACK', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(1001);
  btn.on('pointerover', () => paint(true));
  btn.on('pointerout', () => paint(false));
  // opened when the click is let go, so the game never sees half a click
  btn.on('pointerup', () => openFeedback(scene.game));
}
