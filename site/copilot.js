const sendBtn = document.getElementById('sendBtn');
const queryInput = document.getElementById('queryInput');
const contextInput = document.getElementById('contextInput');
const tokenInput = document.getElementById('copilotToken');
const responseBox = document.getElementById('responseBox');
const statusLine = document.getElementById('statusLine');

function parseContext(raw) {
  if (!raw || !raw.trim()) return null;

  try {
    return JSON.parse(raw);
  } catch {
    return { notes: [raw] };
  }
}

sendBtn.addEventListener('click', async () => {
  const message = queryInput.value.trim();
  if (!message) {
    statusLine.textContent = 'Please type a question first.';
    return;
  }

  const context = parseContext(contextInput.value);
  const token = (tokenInput?.value || '').trim();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  sendBtn.disabled = true;
  statusLine.textContent = 'Working...';
  responseBox.textContent = 'Thinking...';

  try {
    const response = await fetch('/api/copilot', {
      method: 'POST',
      headers,
      body: JSON.stringify({ message, context }),
    });

    const payload = await response.json();
    if (!response.ok || payload.error) {
      throw new Error(payload.error || `Request failed: ${response.status}`);
    }

    statusLine.textContent = `Done (${payload.provider || 'unknown'})`;
    responseBox.textContent = payload.answer;
  } catch (error) {
    statusLine.textContent = 'Something went wrong.';
    responseBox.textContent = String(error?.message || error);
  } finally {
    sendBtn.disabled = false;
  }
});
