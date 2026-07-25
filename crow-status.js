/* =====================================================
   Crow Status — standalone floating widget module.
   UPDATE: Auto-presence (Supabase) added below crowConfig.
   Presence rows refresh automatically every 15 seconds,
   clearing previously-added rows first (data-presence-row)
   so updates happen in place instead of stacking duplicates.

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

  function presenceRowToLabel(row){
    if(row.activity_type === "music" && row.music_title){
      return {
        label: "Listening to",
        value: `${row.music_artist ? row.music_artist + " - " : ""}${row.music_title}`
      };
    }
    if(row.activity_type === "game" && row.game_name){
      return { label: "Playing", value: row.game_name };
    }
    return null;
  }

  function deviceLabel(device){
    if(device === "windows") return "Windows Desktop";
    if(device === "android") return "Android";
    return device;
  }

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

      if(!data || data.length === 0) return;

      data.forEach(row => {
        const activity = presenceRowToLabel(row);
        if(activity){
          const activityRow = document.createElement('div');
          activityRow.className = 'status-row';
          activityRow.setAttribute('data-presence-row', '');
          activityRow.innerHTML = `
            <span class="status-label">${activity.label}</span>
            <span class="status-value">${activity.value}</span>
          `;
          board.appendChild(activityRow);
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
    }catch(err){
      console.error("Presence widget error:", err);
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

    fetchPresence();
    setInterval(fetchPresence, 15000);
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
