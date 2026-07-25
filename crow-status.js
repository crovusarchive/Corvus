/* =====================================================
   Crow Status — standalone floating widget module.
   UPDATE: Auto-presence (Supabase) with live-ticking song
   progress bar and game elapsed-time counter.

   Design note: fetchPresence() runs every 15s and refreshes
   presenceState from Supabase. tickPresenceUI() runs every
   1s and only does local math (no network calls) to move
   the progress bar / update elapsed time smoothly between
   fetches, then gently re-syncs on the next real fetch.

   Requires this line ALSO in your HTML, ABOVE the
   <script src="crow-status.js"> tag:
     <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
===================================================== */
(function(){

  const crowConfig = {
    name: "Lupis",
    status: "Everyday Blue",
    mood: "Dying",
    project: "Nothing",
    obsession: "Sleep, Play Games & Watch Anime",
    energy: "■□□□□",
    coffee: "□□□□□",
    archive: "Growing i huess",
    thought: "Why i need to work?",
    version: "0.1.0",
    objects: 4
  };

  const statusFields = [
    { key: "status",    label: "Current status" },
    { key: "mood",      label: "Mood" },
    { key: "project",   label: "Current project" },
    { key: "obsession", label: "Current obsession" },
    { key: "energy",    label: "Energy",  meter: true },
    { key: "coffee",    label: "Coffee level", meter: true },
    { key: "archive",   label: "Archive state" },
    { key: "version",   label: "Archive version" },
    { key: "objects",   label: "Objects stored" }
  ];

  const presenceConfig = {
    url: "https://udjusndvavmtfxsnhguu.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkanVzbmR2YXZtdGZ4c25oZ3V1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ5MjQ0OTQsImV4cCI6MjEwMDUwMDQ5NH0.JZpXAWo3aXzC6ob8qA2TE3cCoUZW4K6F8uZRdfVUhEk",
    userId: "6c1674b8-60f1-443c-9445-3cc9b2f5e741"
  };

  let presenceClient = null;

  // Holds the most recently fetched values, used by the 1s ticker.
  // fetchedAt is OUR clock's timestamp at the moment we received this
  // data, used to calculate "how much time has passed since" locally.
  let presenceState = {
    music: null, // { title, artist, position, duration, fetchedAt }
    game: null,  // { name, startedAt }
    device: null
  };

  function deviceLabel(device){
    if(device === "windows") return "Windows Desktop";
    if(device === "android") return "Android";
    return device;
  }

  // Formats seconds as "1:23"
  function formatTime(totalSeconds){
    if(totalSeconds == null || isNaN(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
    const m = Math.floor(totalSeconds / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // Formats milliseconds elapsed as "1h 23m" or "23m" or "45s"
  function formatElapsed(ms){
    if(ms == null || ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if(h > 0) return `${h}h ${m}m`;
    if(m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  // Fetches presence rows from Supabase, rebuilds the row markup,
  // and refreshes presenceState for the local ticker to use.
  async function fetchPresence(){
    try{
      if(!window.supabase){
        console.warn("Supabase library not loaded — skipping auto-presence.");
        return;
      }

      if(!presenceClient){
        presenceClient = window.supabase.createClient(presenceConfig.url, presenceConfig.anonKey);
      }

      const { data, error } = await presenceClient
        .from("presence")
        .select("*")
        .eq("user_id", presenceConfig.userId);

      if(error){
        console.error("Presence fetch failed:", error);
        return;
      }

      const board = document.getElementById('crowStatusBoard');
      if(!board) return;

      board.querySelectorAll('[data-presence-row]').forEach(el => el.remove());

      // Reset state — will be repopulated below from fresh data
      presenceState = { music: null, game: null, device: null };

      if(!data || data.length === 0) return;

      data.forEach(row => {
        presenceState.device = row.device;

        if(row.activity_type === "music" && row.music_title){
          presenceState.music = {
            title: row.music_title,
            artist: row.music_artist,
            position: row.position_seconds || 0,
            duration: row.duration_seconds || 0,
            fetchedAt: Date.now()
          };

          const musicRow = document.createElement('div');
          musicRow.className = 'status-row';
          musicRow.setAttribute('data-presence-row', '');
          musicRow.innerHTML = `
            <span class="status-label">Listening to</span>
            <span class="status-value">${row.music_artist ? row.music_artist + " - " : ""}${row.music_title}</span>
          `;
          board.appendChild(musicRow);

          const progressWrap = document.createElement('div');
          progressWrap.className = 'presence-progress-wrap';
          progressWrap.setAttribute('data-presence-row', '');
          progressWrap.innerHTML = `
            <div class="presence-progress-track">
              <div class="presence-progress-fill" id="presenceProgressFill"></div>
            </div>
            <div class="presence-progress-time">
              <span id="presencePositionText">0:00</span>
              <span id="presenceDurationText">0:00</span>
            </div>
          `;
          board.appendChild(progressWrap);
        }

        if(row.activity_type === "game" && row.game_name){
          presenceState.game = {
            name: row.game_name,
            startedAt: row.started_at ? new Date(row.started_at).getTime() : null
          };

          const gameRow = document.createElement('div');
          gameRow.className = 'status-row';
          gameRow.setAttribute('data-presence-row', '');
          gameRow.innerHTML = `
            <span class="status-label">Playing</span>
            <span class="status-value">${row.game_name}</span>
          `;
          board.appendChild(gameRow);

          const elapsedRow = document.createElement('div');
          elapsedRow.className = 'status-row';
          elapsedRow.setAttribute('data-presence-row', '');
          elapsedRow.innerHTML = `
            <span class="status-label">Playing for</span>
            <span class="status-value" id="presenceElapsedText">0s</span>
          `;
          board.appendChild(elapsedRow);
        }

        const deviceRow = document.createElement('div');
        deviceRow.className = 'status-row';
        deviceRow.setAttribute('data-presence-row', '');
        deviceRow.innerHTML = `
          <span class="status-label">Device</span>
          <span class="status-value">${deviceLabel(row.device)}</span>
        `;
        board.appendChild(deviceRow);
      });

      // Do one immediate tick so the bar/text isn't blank until the next 1s interval fires
      tickPresenceUI();
    }catch(err){
      console.error("Presence widget error:", err);
    }
  }

  // Runs every second. Pure local math — no network calls.
  // Moves the song progress bar forward and counts up game elapsed time,
  // based on the last real values fetchPresence() stored in presenceState.
  function tickPresenceUI(){
    if(presenceState.music){
      const m = presenceState.music;
      const secondsSinceFetch = (Date.now() - m.fetchedAt) / 1000;
      const currentPosition = Math.min(m.position + secondsSinceFetch, m.duration || 0);

      const fill = document.getElementById('presenceProgressFill');
      const posText = document.getElementById('presencePositionText');
      const durText = document.getElementById('presenceDurationText');

      if(fill && m.duration > 0){
        const percent = Math.min((currentPosition / m.duration) * 100, 100);
        fill.style.width = percent + '%';
      }
      if(posText) posText.textContent = formatTime(currentPosition);
      if(durText) durText.textContent = formatTime(m.duration);
    }

    if(presenceState.game && presenceState.game.startedAt){
      const elapsedText = document.getElementById('presenceElapsedText');
      if(elapsedText){
        const elapsedMs = Date.now() - presenceState.game.startedAt;
        elapsedText.textContent = formatElapsed(elapsedMs);
      }
    }
  }

  const css = `
    .status-widget{
      position: fixed;
      right: clamp(16px, 4vw, 32px);
      bottom: clamp(16px, 4vw, 32px);
      z-index: 60;
      display:flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    }
    .status-toggle{
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--panel);
      border: 1px solid var(--line);
      color: var(--ink);
      font-size: 22px;
      display:flex;
      align-items:center;
      justify-content:center;
      cursor: pointer;
      box-shadow: 0 10px 30px rgba(0,0,0,0.45);
      transition: border-color 0.2s ease, transform 0.2s ease;
      position: relative;
    }
    .status-toggle:hover{ border-color: var(--accent-dim); transform: translateY(-2px); }
    .status-toggle:focus-visible{ outline: 2px solid var(--accent); outline-offset: 3px; }
    .status-toggle .status-dot{
      position:absolute;
      width: 8px; height: 8px;
      border-radius: 50%;
      background: var(--accent);
      box-shadow: 0 0 8px var(--accent);
      transform: translate(16px, -16px);
      animation: crow-status-pulse 2s ease-in-out infinite;
    }
    .status-panel{
      width: min(300px, 80vw);
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 18px 20px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.5);
      transform-origin: bottom right;
      transform: scale(0.94) translateY(6px);
      opacity: 0;
      pointer-events: none;
      transition: transform 0.18s ease, opacity 0.18s ease;
    }
    .status-widget.open .status-panel{
      transform: scale(1) translateY(0);
      opacity: 1;
      pointer-events: auto;
    }
    .status-panel h3{
      font-family: var(--display);
      font-size: 1rem;
      margin-bottom: 2px;
    }
    .status-panel .status-sub{
      font-family: var(--mono);
      font-size: 0.75rem;
      color: var(--ink-faint);
      margin-bottom: 14px;
    }
    .status-row{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap: 16px;
      padding: 9px 0;
      border-bottom: 1px solid var(--line);
      font-size: 0.84rem;
    }
    .status-row:last-child{ border-bottom: none; }
    .status-row .status-label{
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--ink-faint);
    }
    .status-row .status-value{
      color: var(--ink);
      text-align: right;
      font-weight: 500;
    }
    .status-row .status-value.meter{
      font-family: var(--mono);
      color: var(--accent);
      letter-spacing: 0.05em;
    }
    .status-note{
      margin-top: 14px;
      font-family: var(--mono);
      font-size: 0.76rem;
      color: var(--ink-faint);
      line-height: 1.6;
      border-left: 2px solid var(--accent-dim);
      padding-left: 12px;
    }
    .presence-progress-wrap{
      padding: 4px 0 9px;
      border-bottom: 1px solid var(--line);
    }
    .presence-progress-track{
      width: 100%;
      height: 4px;
      background: var(--line);
      border-radius: 2px;
      overflow: hidden;
    }
    .presence-progress-fill{
      height: 100%;
      width: 0%;
      background: var(--accent);
      border-radius: 2px;
      transition: width 0.9s linear;
    }
    .presence-progress-time{
      display:flex;
      justify-content:space-between;
      margin-top: 6px;
      font-family: var(--mono);
      font-size: 0.68rem;
      color: var(--ink-faint);
    }
    @keyframes crow-status-pulse{
      0%, 100%{ opacity:1; }
      50%{ opacity:0.35; }
    }
    @media (max-width: 640px){
      .status-widget{ right: 14px; bottom: 14px; }
    }
    @media (prefers-reduced-motion: reduce){
      .status-dot{ animation: none; }
    }
  `;

  const html = `
    <div class="status-widget" id="crowStatusWidget">
      <div class="status-panel" id="crowStatusPanel">
        <h3>Crow status</h3>
        <p class="status-sub">// updated whenever the crow remembers to.</p>
        <div id="crowStatusBoard"></div>
        <p class="status-note" id="crowStatusNote"></p>
      </div>
      <button class="status-toggle" id="crowStatusToggle" aria-expanded="false" aria-controls="crowStatusPanel" aria-label="Toggle crow status">
        <span class="status-dot" aria-hidden="true"></span>
        <span aria-hidden="true">🐦‍⬛</span>
      </button>
    </div>
  `;

  function init(){
    const style = document.createElement('style');
    style.setAttribute('data-crow-status', '');
    style.textContent = css;
    document.head.appendChild(style);

    const holder = document.createElement('div');
    holder.innerHTML = html.trim();
    document.body.appendChild(holder.firstElementChild);

    const board = document.getElementById('crowStatusBoard');
    const note = document.getElementById('crowStatusNote');

    statusFields.forEach(field => {
      const value = crowConfig[field.key];
      if(value === undefined || value === null || value === '') return;
      const row = document.createElement('div');
      row.className = 'status-row';
      row.innerHTML = `
        <span class="status-label">${field.label}</span>
        <span class="status-value${field.meter ? ' meter' : ''}">${value}</span>
      `;
      board.appendChild(row);
    });

    if(crowConfig.thought){
      note.textContent = `// today's thought: "${crowConfig.thought}"`;
    } else {
      note.style.display = 'none';
    }

    const widget = document.getElementById('crowStatusWidget');
    const toggle = document.getElementById('crowStatusToggle');

    function open(){
      widget.classList.add('open');
      toggle.setAttribute('aria-expanded', 'true');
    }
    function close(){
      widget.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
    function toggleWidget(){
      widget.classList.contains('open') ? close() : open();
    }

    toggle.addEventListener('click', toggleWidget);

    document.addEventListener('click', (e) => {
      if(widget.classList.contains('open') && !widget.contains(e.target)){
        close();
      }
    });
    document.addEventListener('keydown', (e) => {
      if(e.key === 'Escape') close();
    });

    ['navStatusLink', 'footStatusLink'].forEach(id => {
      const link = document.getElementById(id);
      if(link){
        link.addEventListener('click', (e) => {
          e.preventDefault();
          open();
        });
      }
    });

    // Auto-presence: fetch every 15s (real data), tick every 1s (local math only)
    fetchPresence();
    setInterval(fetchPresence, 15000);
    setInterval(tickPresenceUI, 1000);
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
