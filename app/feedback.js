/* Feedback about the app itself, written or spoken. Adds its own button and window,
   so a page only needs app/feedback.css and this file. (Notes are something else: they
   are about the design, between homeowner and designer.) */

/* Where feedback goes: an https address that accepts a form post (multipart/form-data) from
   this website and answers with a 2xx status. Fields: kind, message, name, email, sent, page,
   place, screen, browser, build, and the files "voice" and "picture".
   While this is empty, feedback can only be saved to a file. */
const SEND_TO = '';

const LONGEST = 180, // seconds of one recording
  SOUNDS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'],
  DRAFT = 'home-designer.feedback',
  touch = matchMedia('(pointer: coarse)').matches,
  canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder),
  icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,
  mic = icon('M12 3.500a2.500 2.500 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-5 0V6A2.500 2.500 0 0 1 12 3.500M6 11a6 6 0 0 0 12 0M12 17v3.500'),
  clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
  safe = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const open = document.createElement('button');
open.id = 'feedback';
open.type = 'button';
open.title = 'Send feedback';
open.setAttribute('aria-label', 'Send feedback');
open.setAttribute('aria-haspopup', 'dialog');
open.innerHTML = `${icon('M4 10v4h3l8 4V6l-8 4zM18 9.500a4 4 0 0 1 0 5M7.500 14.500l1 5H11l-1-4')}<span>Feedback</span>`;
(document.querySelector('#where') || document.querySelector('header') || document.body).append(open);

const box = document.createElement('dialog');
box.id = 'fb';
box.setAttribute('aria-labelledby', 'fbTitle');
box.innerHTML = `
<form id="fbForm">
  <div class="fbHead"><h2 id="fbTitle">Send feedback</h2><button type="button" id="fbClose" class="icon" aria-label="Close" title="Close">${icon('M6 6l12 12M18 6L6 18')}</button></div>
  <div class="fbKinds" role="radiogroup" aria-label="What is it about?">
    <label><input type="radio" name="kind" value="problem"><span>A problem</span></label>
    <label><input type="radio" name="kind" value="idea" checked><span>An idea</span></label>
    <label><input type="radio" name="kind" value="other"><span>Something else</span></label>
  </div>
  <textarea id="fbText" rows="4" maxlength="4000" aria-label="Your feedback" placeholder="${canRecord ? 'Write it here, or record it below' : 'Write it here'}"></textarea>
  <div class="fbLine"><button type="button" id="fbMic" class="fbPlain" aria-pressed="false">${mic}<span>Record</span></button>
    <audio id="fbPlay" controls hidden></audio><button type="button" id="fbDrop" class="icon" aria-label="Remove the recording" title="Remove the recording" hidden>${icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13')}</button></div>
  <label id="fbPicture" class="fbCheck" hidden><input type="checkbox" id="fbWithPicture" checked><img alt=""><span>Add this picture of what I see</span></label>
  <div class="fbWho"><input id="fbName" maxlength="80" autocomplete="name" aria-label="Your name (optional)" placeholder="Name (optional)"><input id="fbEmail" type="email" maxlength="200" autocomplete="email" aria-label="Your email, if you would like an answer (optional)" placeholder="Email for an answer (optional)"></div>
  <details><summary>What is sent along</summary><dl></dl></details>
  <p id="fbNote" role="status"></p>
  <div class="fbLine fbEnd"><button type="button" id="fbFile" class="fbPlain" hidden>Save to a file</button><button id="fbSend" class="main" disabled>Send</button></div>
</form>
<div id="fbDone" hidden><h2>Thank you</h2><p>Your feedback was sent.</p><button type="button" class="main">Close</button></div>`;
document.body.append(box);

const $ = (id) => box.querySelector('#' + id),
  text = $('fbText'),
  play = $('fbPlay'),
  say = (words) => ($('fbNote').textContent = words);

let voice = null, // the finished recording
  recording = null, // {stop, done} while the microphone is on
  asking = false, // while the browser asks for the microphone
  picture = null,
  shot = 0,
  facts = {},
  sending = false;

const written = () => text.value.trim(),
  day = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  ending = (blob) => (blob.type.includes('mp4') ? 'm4a' : 'webm');

/* the design as it is now, when there is one (window.twin comes from app.js) */
const design = () => {
  try {
    return window.twin && !twin.loading ? twin : null;
  } catch {
    return null;
  }
};
function look() {
  const now = design(),
    place =
      now &&
      [
        now.state.floors.find((f) => f.id === now.floor)?.title,
        document.querySelector('#roomName')?.textContent,
        now.api().state.time,
      ];
  return {
    page: now ? new URL('design.html#' + now.shareCode(), location.href).href : location.href.split('#')[0],
    place: place ? place.filter(Boolean).join(', ') : document.querySelector('h1')?.textContent || document.title,
    screen: `${innerWidth} × ${innerHeight}, ${devicePixelRatio}x${touch ? ', touch' : ''}`,
    browser: navigator.userAgent,
    build: document.querySelector('meta[name="build"]')?.content || '',
  };
}
/* read in the same frame it is drawn in: afterwards the canvas is empty */
const shoot = () =>
  new Promise((done) => {
    const now = design();
    if (!now) return done(null);
    const house = now.api();
    house.wake?.();
    document.querySelector('#frames iframe.on').contentWindow.requestAnimationFrame(() =>
      house.renderer.domElement.toBlob(done, 'image/jpeg', 0.85),
    );
  }).catch(() => null);

function showPicture(blob) {
  const img = $('fbPicture').querySelector('img');
  if (img.src) URL.revokeObjectURL(img.src);
  picture = blob;
  $('fbPicture').hidden = !blob;
  if (blob) img.src = URL.createObjectURL(blob);
  else img.removeAttribute('src');
}
function showVoice(blob) {
  if (play.src) URL.revokeObjectURL(play.src);
  voice = blob;
  play.hidden = $('fbDrop').hidden = !blob;
  if (blob) play.src = URL.createObjectURL(blob);
  else play.removeAttribute('src');
  update();
}
function update(seconds = 0) {
  const on = !!recording;
  $('fbMic').hidden = !canRecord || (!!voice && !on);
  $('fbMic').disabled = asking || sending;
  $('fbMic').setAttribute('aria-pressed', on);
  $('fbMic').querySelector('span').textContent = on ? `Stop ${clock(seconds)}` : 'Record';
  $('fbDrop').disabled = sending;
  const ready = !sending && (written() || voice || on);
  $('fbSend').disabled = $('fbFile').disabled = !ready;
  $('fbSend').textContent = sending ? 'Sending…' : SEND_TO ? 'Send' : 'Save to a file';
}

/* ---- the microphone ---- */
async function record() {
  say('');
  asking = true;
  update();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    say(
      e.name === 'NotFoundError'
        ? 'No microphone was found.'
        : 'The microphone is not allowed for this page. Allow it in the settings of your browser.',
    );
  }
  asking = false;
  if (!stream || !box.open || sending) {
    stream?.getTracks().forEach((t) => t.stop());
    return update();
  }
  const types = [...SOUNDS.filter((t) => MediaRecorder.isTypeSupported(t)), undefined];
  let finish, recorder, started, timer;
  const mine = {
      done: new Promise((r) => (finish = r)),
      stop: () => {
        types.length = 0; // no further try
        if (recorder.state !== 'inactive') recorder.stop();
      },
    },
    seconds = () => (performance.now() - started) / 1000,
    end = (blob) => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      recording = null;
      showVoice(blob);
      if (!blob) say('Nothing was recorded. Please try again.');
      finish();
    },
    /* some browsers name a kind of sound they then cannot record: try the next one */
    begin = () => {
      const parts = [];
      let failed = false;
      started = performance.now();
      try {
        recorder = new MediaRecorder(stream, { mimeType: types.shift(), audioBitsPerSecond: 32000 });
        recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
        recorder.onerror = () => (failed = true);
        recorder.onstop = () => {
          if (failed && !parts.length && types.length) return begin();
          const blob = new Blob(parts, { type: (recorder.mimeType || 'audio/webm').split(';')[0] });
          end(blob.size ? blob : null);
        };
        recorder.start();
      } catch {
        if (types.length) begin();
        else end(null);
      }
    };
  recording = mine;
  begin();
  if (recording !== mine) return;
  stream.getTracks().forEach((t) => (t.onended = mine.stop));
  timer = setInterval(() => (seconds() >= LONGEST ? mine.stop() : update(seconds())), 250);
  update();
}

/* ---- sending ---- */
const parts = () => ({
  kind: box.querySelector('[name=kind]:checked').value,
  message: written(),
  name: $('fbName').value.trim(),
  email: $('fbEmail').value.trim(),
  sent: new Date().toISOString(),
  ...facts,
});
const shown = () => (picture && $('fbWithPicture').checked ? picture : null);

async function send() {
  const form = new FormData();
  for (const [k, v] of Object.entries(parts())) form.append(k, v);
  if (voice) form.append('voice', voice, 'feedback.' + ending(voice));
  if (shown()) form.append('picture', shown(), 'view.jpg');
  const answer = await fetch(SEND_TO, {
    method: 'POST',
    body: form,
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(60000),
  });
  if (!answer.ok) throw new Error('Answer ' + answer.status);
}
const inline = (blob) =>
  new Promise((done, lost) => {
    const r = new FileReader();
    r.onload = () => done(r.result);
    r.onerror = () => lost(r.error);
    r.readAsDataURL(blob);
  });
async function toFile() {
  const { message, ...rest } = parts(),
    name = `Feedback, ${day()}.html`,
    page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Feedback</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 16px}p{white-space:pre-wrap}img{max-width:100%}audio{width:100%}dt{font-weight:600}dd{margin:0 0 8px;overflow-wrap:anywhere}</style></head><body>
<h1>Feedback</h1>
${message ? `<p>${safe(message)}</p>` : ''}
${voice ? `<audio controls src="${await inline(voice)}"></audio>` : ''}
${shown() ? `<img alt="What was seen" src="${await inline(shown())}">` : ''}
<dl>${list(rest)}</dl></body></html>`,
    file = new File([page], name, { type: 'text/html' });
  if (touch && navigator.canShare?.({ files: [file] }))
    try {
      await navigator.share({ files: [file] });
      return '';
    } catch (e) {
      if (e.name !== 'NotAllowedError') throw e;
    }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  box.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return `Saved to your downloads as “${name}”`;
}
const list = (all) =>
  Object.entries(all)
    .filter(([, v]) => v)
    .map(([k, v]) => `<dt>${safe(k[0].toUpperCase() + k.slice(1))}</dt><dd>${safe(v)}</dd>`)
    .join('');

function keep() {
  try {
    if (text.value) sessionStorage.setItem(DRAFT, text.value);
    else sessionStorage.removeItem(DRAFT);
  } catch {}
}
async function submit(act) {
  if (sending) return;
  sending = true;
  say('');
  update();
  if (recording) {
    const { stop, done } = recording;
    stop();
    await done;
  }
  try {
    if (written() || voice) await act();
  } finally {
    sending = false;
    update();
  }
}
const save = () =>
  submit(async () => {
    try {
      say(await toFile());
    } catch (e) {
      if (e.name !== 'AbortError') say('The file could not be made. Please try again.');
    }
  });

$('fbForm').onsubmit = (e) => {
  e.preventDefault();
  if (!SEND_TO) return save();
  submit(async () => {
    try {
      await send();
    } catch (e) {
      console.warn('the feedback was not sent', e);
      $('fbFile').hidden = false;
      return say('This could not be sent. Nothing is lost: please try again, or save it to a file.');
    }
    text.value = '';
    keep();
    showVoice(null);
    $('fbFile').hidden = true;
    $('fbForm').hidden = true;
    $('fbDone').hidden = false;
    $('fbDone').querySelector('button').focus();
  });
};
$('fbFile').onclick = save;
$('fbMic').onclick = () => (recording ? recording.stop() : record());
$('fbDrop').onclick = () => {
  showVoice(null);
  $('fbMic').focus();
};
text.oninput = () => {
  keep();
  update();
};
text.onkeydown = (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !$('fbSend').disabled) $('fbForm').requestSubmit();
};

/* ---- opening and closing ---- */
open.onclick = async () => {
  if (!sending) {
    $('fbForm').hidden = false;
    $('fbDone').hidden = true;
    say(SEND_TO ? '' : 'Feedback cannot be sent from here yet. You can save it to a file and pass it on.');
    facts = look();
    box.querySelector('dl').innerHTML = list(facts);
    showPicture(null);
    const mine = ++shot; // a slow device may still be busy with an earlier one
    shoot().then((blob) => mine === shot && !sending && $('fbDone').hidden && showPicture(blob));
  }
  update();
  box.showModal();
  if (!touch) text.focus();
};
$('fbClose').onclick = $('fbDone').querySelector('button').onclick = () => box.close();
box.onclose = () => {
  recording?.stop(); // what was said so far is kept
  play.pause();
};
/* the app has keys of its own: H hides the controls, the arrows walk */
box.addEventListener('keydown', (e) => e.stopPropagation());
/* the app reloads by itself when there is a newer version: not over an unsent message */
addEventListener('beforeunload', (e) => {
  if (sending || recording || voice || (box.open && written())) e.preventDefault();
});
try {
  text.value = sessionStorage.getItem(DRAFT) || '';
} catch {}
update();
