(function () {
  'use strict';

  const script = document.currentScript.src;
  const roomUrl = new URL('./room.mjs', script).href;
  const filesUrl = new URL('./files.mjs', script).href;
  const pairingUrl = new URL('./pairing.mjs', script).href;
  const inviteUrl = new URL('../../?tools=relay-chat', script).href;
  const toolPage = new URL('../../tool-pages/relay-chat/', script);
  const roomPattern = /^[a-f0-9]{32}$/;
  const messagePattern = /^[a-f0-9-]{36}$/;
  const reactions = [['👍', 'Thumbs up'], ['❤️', 'Heart'], ['😂', 'Laugh']];
  const messageLimit = 2000;
  const topicPattern = /^[a-z0-9][a-z0-9-]{0,23}$/;
  const sizeFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const voiceChannels = ['Lounge', 'Gaming'];

  function render() {
    return `
      <section class="tool-workspace relay-chat">
        <form class="relay-chat-lobby" data-chat-lobby>
          <div class="relay-chat-intro">
            <h2 data-chat-lobby-title>Talk in a room</h2>
            <p>Share an invite to chat, pass files, or hop on an audio call. No account needed.</p>
          </div>
          <div class="relay-chat-fields">
            <button type="button" class="relay-chat-button relay-chat-primary relay-chat-lobby-scan" data-chat-lobby-scan>Scan a code</button>
            <div class="relay-chat-pairing" data-chat-pair-panel>
              <canvas data-chat-pair-qr role="img" aria-label="PC pairing QR code"></canvas>
              <label>Pairing code <span class="relay-chat-code-row"><input data-chat-pair-token readonly>
                <button type="button" class="relay-chat-button" data-chat-pair-copy>Copy</button></span></label>
              <div class="relay-chat-pair-meta"><span role="status" data-chat-pair-status></span><span data-chat-pair-expiry></span></div>
              <p>On a phone that’s already in a room, choose Scan and point it here to bring this PC in.</p>
            </div>
            <button type="button" class="relay-chat-button relay-chat-primary" data-chat-create>Create a room</button>
            <div class="relay-chat-join">
              <label>Have an invite? <input name="invite" maxlength="2048" placeholder="Paste a link or room code" spellcheck="false"></label>
              <button type="submit" class="relay-chat-button" value="join">Join</button>
            </div>
            <label class="relay-chat-password">Room password <input name="password" maxlength="128" type="password" placeholder="Optional" autocomplete="off"></label>
          </div>
        </form>

        <div class="relay-chat-room" data-chat-room hidden>
          <header class="relay-chat-header">
            <button type="button" class="relay-chat-button relay-chat-mobile-nav" data-chat-nav aria-label="Room navigation" aria-expanded="false">☰</button>
            <div class="relay-chat-room-heading"><h2>Room</h2><h2 class="relay-chat-mobile-title" data-chat-mobile-title></h2><p data-chat-connection role="status"></p></div>
            <div class="relay-chat-actions">
              <button type="button" class="relay-chat-button" data-chat-open-invite aria-expanded="false">Invite</button>
              <button type="button" class="relay-chat-button" data-chat-scan aria-label="Scan a code" aria-expanded="false"><span>Scan</span><span aria-hidden="true">+</span></button>
              <button type="button" class="relay-chat-button" data-chat-leave>Leave room</button>
            </div>
          </header>
          <div class="relay-chat-invite" data-chat-invite-fallback hidden>
            <canvas data-chat-invite-qr role="img" aria-label="Room invite QR code"></canvas>
            <label>Room invite <span class="relay-chat-code-row"><input data-chat-invite-text type="text" readonly>
              <button type="button" class="relay-chat-button" data-chat-invite>Copy invite</button></span></label>
          </div>
          <div class="relay-chat-voice-strip" data-chat-voice-strip hidden>
            <button type="button" class="relay-chat-button relay-chat-nav" data-chat-voice-current></button>
            <button type="button" class="relay-chat-button" data-chat-strip-mute aria-pressed="false">Mute</button>
            <button type="button" class="relay-chat-button" data-chat-strip-leave>Leave audio</button>
          </div>
          <div class="relay-chat-layout">
            <div class="relay-chat-conversation" data-chat-text-view>
              <div class="relay-chat-conversation-header"><h3 data-chat-conversation></h3></div>
              <div class="relay-chat-timeline" data-chat-timeline role="log" aria-label="Room messages" tabindex="0">
                <p class="relay-chat-empty" data-chat-empty>Messages will appear here. Copy the invite to bring someone in.</p>
              </div>
              <form class="relay-chat-compose" data-chat-compose>
                <div class="relay-chat-attach" data-chat-attach-panel hidden>
                  <label>Send a file to <select data-chat-recipient></select></label>
                  <button type="button" class="relay-chat-button" data-chat-pick>Choose file</button>
                  <input type="file" data-chat-file hidden>
                </div>
                <div class="relay-chat-compose-row">
                  <button type="button" class="relay-chat-button relay-chat-plus" data-chat-attach aria-label="Attach a file" aria-expanded="false" disabled>+</button>
                  <label class="sr-only" for="relay-chat-message">Message</label>
                  <input id="relay-chat-message" data-chat-message maxlength="${messageLimit}" placeholder="Write a message" autocomplete="off" disabled>
                  <button type="submit" class="relay-chat-button relay-chat-primary" data-chat-send disabled>Send</button>
                </div>
              </form>
            </div>
            <section class="relay-chat-voice-view" data-chat-voice-view hidden>
              <header><h2 data-chat-voice-title></h2><span data-chat-voice-count></span></header>
              <div class="relay-chat-voice-cards" data-chat-voice-cards></div>
              <div class="relay-chat-voice-controls">
                <div class="relay-chat-actions">
                  <button type="button" class="relay-chat-button relay-chat-primary" data-chat-call>Join voice</button>
                  <button type="button" class="relay-chat-button" data-chat-mute aria-pressed="false" hidden>Mute</button>
                  <button type="button" class="relay-chat-button" data-chat-deafen aria-pressed="false" hidden>Deafen</button>
                  <button type="button" class="relay-chat-button" data-chat-play hidden>Enable audio</button>
                </div>
                <p>Your microphone is only used after you join. Audio goes directly between devices.</p>
              </div>
            </section>
            <aside class="relay-chat-people" data-chat-navigation aria-label="Room navigation">
              <section class="relay-chat-rail-section">
                <h3>Text</h3>
                <div class="relay-chat-links" data-chat-channels></div>
                <form class="relay-chat-channel-form" data-chat-channel-form>
                  <label class="sr-only" for="relay-chat-channel-name">Channel name</label>
                  <input id="relay-chat-channel-name" data-chat-channel-name maxlength="24" placeholder="New channel">
                  <button type="submit" class="relay-chat-button" aria-label="Add channel">+</button>
                </form>
              </section>
              <section class="relay-chat-rail-section">
                <h3>Voice</h3>
                <div class="relay-chat-links" data-chat-voices></div>
              </section>
              <section class="relay-chat-rail-section">
                <h3>People <span data-chat-count></span></h3>
                <ul data-chat-people></ul>
              </section>
              <section class="relay-chat-rail-section relay-chat-preferences" aria-label="Chat preferences">
                <label><input type="checkbox" data-chat-chime checked> Message chime</label>
                <label><input type="checkbox" data-chat-auto-images> Auto-receive image previews up to 12 MiB</label>
                <label><input type="checkbox" data-chat-history> Share my recent channel messages with new arrivals</label>
              </section>
              <form class="relay-chat-rail-section relay-chat-identity" data-chat-identity>
                <label class="sr-only" for="relay-chat-name">Display name</label>
                <input id="relay-chat-name" data-chat-name maxlength="24" autocomplete="nickname">
                <button type="submit" class="relay-chat-button">Rename</button>
              </form>
            </aside>
          </div>
          <div data-chat-audio hidden></div>
        </div>
        <section class="relay-chat-scanner" data-chat-scan-panel hidden aria-label="Scan a code">
          <header><button type="button" class="relay-chat-button" data-chat-scan-close>Close</button><span>Scan a code</span></header>
          <div class="relay-chat-scan-preview">
            <video data-chat-scan-video playsinline muted hidden></video>
            <div class="relay-chat-viewfinder" aria-hidden="true"></div>
            <p>Point at a room invite, or scan a PC’s pairing code to invite it.</p>
          </div>
          <div class="relay-chat-actions relay-chat-manual-code">
            <label>QR text or code <input data-chat-scan-token maxlength="2048" spellcheck="false"></label>
            <button type="button" class="relay-chat-button" data-chat-send-pair>Continue</button>
          </div>
          <p role="status" data-chat-scan-status></p>
          <section class="relay-chat-confirm" data-chat-confirm hidden>
            <h2 data-chat-confirm-title></h2>
            <p data-chat-confirm-detail></p>
            <button type="button" class="relay-chat-button relay-chat-primary" data-chat-confirm-yes></button>
            <button type="button" class="relay-chat-button" data-chat-confirm-no>Cancel</button>
          </section>
        </section>
        <p class="relay-chat-status" data-chat-status role="status"></p>
        <p class="relay-chat-privacy">Messages stay in this tab. Public Nostr relays help peers connect. Chat, files, and audio go directly between devices.</p>
      </section>`;
  }

  function node(tag, className = '', value = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    return element;
  }

  function button(label) {
    const element = node('button', 'relay-chat-button', label);
    element.type = 'button';
    return element;
  }

  function parseInvite(value) {
    const raw = value.trim();
    if (roomPattern.test(raw)) return { code: raw, protectedRoom: false };
    try {
      const url = new URL(raw, window.location.href);
      const app = new URL(inviteUrl);
      const isAppPage = url.pathname === app.pathname || url.pathname === `${app.pathname}index.html`;
      if (url.origin !== app.origin ||
          !(url.pathname === toolPage.pathname ||
            (isAppPage && url.searchParams.get('tools') === 'relay-chat'))) return null;
      const params = new URLSearchParams(url.hash.slice(1));
      const code = params.get('room');
      if (roomPattern.test(code || '')) return { code, protectedRoom: params.get('protected') === '1' };
    } catch {}
    return null;
  }

  function mount(container) {
    const root = container.querySelector('.relay-chat');
    const get = name => root.querySelector(`[data-chat-${name}]`);
    const events = new AbortController();
    const options = { signal: events.signal };
    const lobby = get('lobby');
    const roomView = get('room');
    const timeline = get('timeline');
    const empty = get('empty');
    const composer = get('message');
    const status = get('status');
    const recipient = get('recipient');
    const attachPanel = get('attach-panel');
    const inviteFallback = get('invite-fallback');
    const state = window.readToolState();
    const incoming = state.get('room');
    if (roomPattern.test(incoming || '')) {
      lobby.elements.invite.value = window.location.href;
      get('lobby-title').textContent = 'Join a room';
      get('create').hidden = true;
      if (state.get('protected') === '1') lobby.elements.password.placeholder = 'Required for this room';
    }

    let active;
    let copyTimer;
    let audioContext;
    let pairController;
    let pairRefresh;
    let pairClock;
    let scanController;
    let scanTrigger;
    let finishConfirmation;
    let sendingPair = false;
    const narrow = matchMedia('(max-width: 670px)');
    const nickname = () => {
      try { return localStorage.getItem('relay-chat-name')?.trim().slice(0, 24) || ''; } catch { return ''; }
    };
    const scanned = new Set();
    const preferences = ['chime', 'auto-images'];
    for (const key of preferences) {
      const field = get(key);
      try {
        const saved = localStorage.getItem(`relay-chat-${key}`);
        if (saved !== null) field.checked = saved === 'true';
      } catch {}
      field.addEventListener('change', () => {
        try { localStorage.setItem(`relay-chat-${key}`, String(field.checked)); } catch {}
      }, options);
    }
    const report = message => { status.textContent = message; };

    function unlockChime() {
      if (!get('chime').checked) return;
      try {
        audioContext ??= new AudioContext();
        if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
      } catch {}
    }

    function chime() {
      if (!get('chime').checked || audioContext?.state !== 'running') return;
      const at = audioContext.currentTime;
      const gain = audioContext.createGain();
      const tone = audioContext.createOscillator();
      tone.type = 'sine';
      tone.frequency.setValueAtTime(740, at);
      tone.frequency.setValueAtTime(980, at + .07);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(.07, at + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .19);
      tone.connect(gain).connect(audioContext.destination);
      tone.start(at);
      tone.stop(at + .2);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    }

    root.addEventListener('pointerdown', unlockChime, options);
    root.addEventListener('keydown', unlockChime, options);

    function send(current, packet, target) {
      if (!current.transport) return Promise.resolve();
      return current.transport.send(packet, target);
    }

    function broadcast(current, packet, target) {
      void send(current, packet, target).catch(() => {
        if (active === current) report('A peer could not be reached. Try again once they reconnect.');
      });
    }

    function profile(current, target) {
      broadcast(current, { kind: 'profile', name: current.name, call: current.call, voice: current.voice,
        muted: current.muted, speaking: current.speaking,
        topics: [...current.topics] }, target);
    }

    function greet(current, id) {
      const peer = current.peers.get(id);
      if (!current.transport || !peer || peer.greeted) return;
      peer.greeted = true;
      profile(current, id);
      if (get('history').checked) {
        for (const packet of current.publicHistory) broadcast(current, { ...packet, kind: 'history' }, id);
      }
    }

    function dm(id) { return `dm/${id}`; }

    function selectedPeer(current) {
      return current.conversation.startsWith('dm/') ? current.conversation.slice(3) : '';
    }

    function conversationLabel(current) {
      const peer = selectedPeer(current);
      return peer ? current.peers.get(peer)?.name ?? current.names.get(peer) ?? 'Guest'
        : `# ${current.conversation.slice(5)}`;
    }

    function linkTo(current, key, label) {
      const item = button(label);
      const unread = current.unread.get(key);
      item.classList.add('relay-chat-nav');
      item.setAttribute('aria-pressed', String(key.startsWith('voice/')
        ? current.voiceView === key.slice(6) : !current.voiceView && current.conversation === key));
      item.title = label;
      if (unread) item.append(node('span', 'relay-chat-unread', String(unread)));
      item.addEventListener('click', () => {
        if (key.startsWith('voice/')) showVoice(current, key.slice(6));
        else selectConversation(current, key);
        showNavigation(false);
      });
      return item;
    }

    function selectConversation(current, key) {
      current.voiceView = '';
      get('text-view').hidden = false;
      get('voice-view').hidden = true;
      if (current.conversation !== key) {
        current.drafts.set(current.conversation, composer.value);
        current.conversation = key;
        composer.value = current.drafts.get(key) || '';
      }
      current.unread.delete(key);
      let found = false;
      for (const row of timeline.querySelectorAll('[data-conversation]')) {
        row.hidden = row.dataset.conversation !== key;
        if (!row.hidden) found = true;
      }
      const direct = selectedPeer(current);
      empty.hidden = found;
      empty.textContent = direct ? 'No direct messages yet.' : 'No messages in this channel yet.';
      get('conversation').textContent = conversationLabel(current);
      showAttach(false);
      drawPeople(current);
      timeline.scrollTop = timeline.scrollHeight;
    }

    function showNavigation(open) {
      roomView.dataset.navigationOpen = String(open);
      get('nav').setAttribute('aria-expanded', String(open));
    }

    function showVoice(current, channel) {
      current.voiceView = channel;
      get('text-view').hidden = true;
      get('voice-view').hidden = false;
      drawPeople(current);
    }

    function drawVoice(current) {
      const selected = current.voiceView || current.voice || voiceChannels[0];
      const connected = current.voice === selected;
      const inChannel = [...current.peers.values()].filter(peer => peer.call && peer.voice === selected);
      const count = inChannel.length + Number(connected);
      get('voice-title').textContent = selected;
      get('voice-count').textContent = `Voice · ${count} in channel`;
      get('call').disabled = !current.transport || current.startingVoice;
      get('call').textContent = connected ? 'Leave voice' : current.stream ? 'Switch to this channel' : 'Join voice';
      get('mute').hidden = get('deafen').hidden = !connected;
      get('voice-strip').hidden = !current.call;
      get('voice-current').textContent = `Voice · ${current.voice ?? ''}`;
      get('strip-mute').textContent = current.muted ? 'Unmute' : 'Mute';
      get('strip-mute').setAttribute('aria-pressed', String(Boolean(current.muted)));
      const cards = [...inChannel.map(peer => [peer, false]), [current, true]].map(([person, self]) => {
        const present = self ? connected : true;
        const card = node('article', 'relay-chat-voice-card');
        card.dataset.state = !present ? 'away' : person.muted ? 'muted' : person.speaking ? 'speaking' : 'connected';
        card.append(node('span', 'relay-chat-avatar', Array.from(person.name)[0].toUpperCase()),
          node('h3', '', self ? `${person.name} · you` : person.name),
          node('span', 'relay-chat-voice-badge', !present ? 'Not in voice' : person.muted ? 'Muted' : person.speaking ? 'Speaking' : 'Connected'));
        return card;
      });
      get('voice-cards').replaceChildren(...cards);
    }

    function noteUnread(current, key) {
      if (key === current.conversation) return;
      current.unread.set(key, (current.unread.get(key) || 0) + 1);
      drawPeople(current);
    }

    function drawPeople(current) {
      const own = [current.name, current.call, current.muted, true];
      const people = [own, ...Array.from(current.peers.values(), peer => [peer.name, peer.call, peer.muted])];
      const ids = [...current.peers.keys()];
      get('people').replaceChildren(...people.map(([name, call, muted, self], index) => {
        const row = node('li');
        row.append(node('span', 'relay-chat-avatar', Array.from(name)[0].toUpperCase()));
        row.append(self ? node('span', 'relay-chat-person-name', `${name} (you)`)
          : linkTo(current, dm(ids[index - 1]), name));
        if (call) row.append(node('span', 'relay-chat-voice-label', muted ? 'Muted' : 'In audio'));
        return row;
      }));
      for (const [id, name] of current.names) {
        if (current.peers.has(id) || !current.directChats.has(id)) continue;
        const row = node('li', 'relay-chat-offline');
        row.append(linkTo(current, dm(id), name), node('span', 'relay-chat-voice-label', 'Offline'));
        get('people').append(row);
      }
      const count = current.peers.size;
      get('count').textContent = String(people.length);
      get('connection').textContent = `${people.length} online`;
      const direct = selectedPeer(current);
      get('conversation').textContent = conversationLabel(current);
      get('channels').replaceChildren(...Array.from(current.topics, topic => linkTo(current, `room/${topic}`, `# ${topic}`)));
      composer.placeholder = `Message ${conversationLabel(current)}`;
      composer.disabled = get('send').disabled = direct ? !current.peers.has(direct) : count === 0;
      get('mobile-title').textContent = current.voiceView || conversationLabel(current);
      get('voices').replaceChildren(...voiceChannels.map(channel => {
        const group = node('div', 'relay-chat-voice-group');
        group.append(linkTo(current, `voice/${channel}`, channel));
        if (current.voiceView === channel) {
          for (const peer of current.peers.values()) {
            if (peer.call && peer.voice === channel) group.append(node('span', 'relay-chat-voice-member', peer.name));
          }
          if (current.call && current.voice === channel) group.append(node('span', 'relay-chat-voice-member', `${current.name} · you`));
        }
        return group;
      }));
      drawVoice(current);
      const previous = recipient.value;
      recipient.replaceChildren(...Array.from(current.peers, ([id, peer]) => {
        const option = node('option', '', peer.name);
        option.value = id;
        return peer.fileReady && (!direct || id === direct) ? option : null;
      }).filter(Boolean));
      if (Array.from(recipient.options).some(option => option.value === previous)) recipient.value = previous;
      get('attach').disabled = !recipient.options.length;
      if (get('attach').disabled) showAttach(false);
    }

    function showAttach(open) {
      attachPanel.hidden = !open;
      get('attach').setAttribute('aria-expanded', String(open));
    }

    function append(current, row, conversation) {
      const nearEnd = timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight < 110;
      row.dataset.conversation = conversation;
      row.hidden = current.conversation !== conversation;
      if (!row.hidden) empty.hidden = true;
      timeline.append(row);
      if (nearEnd && !row.hidden) timeline.scrollTop = timeline.scrollHeight;
    }

    function messageRow(name, isOwn) {
      const row = node('article', isOwn ? 'relay-chat-message relay-chat-own' : 'relay-chat-message');
      const author = node('div', 'relay-chat-message-meta');
      const now = new Date();
      const time = node('time', '', now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
      time.dateTime = now.toISOString();
      author.append(node('b', '', name), time);
      row.append(author);
      return row;
    }

    function addMessage(current, author, id, text, conversation, earlier = false) {
      const key = `${author}/${id}`;
      if (current.messages.has(key)) return;
      const isOwn = author === current.transport?.id;
      const row = messageRow(isOwn ? current.name : current.peers.get(author)?.name || 'Guest', isOwn);
      if (earlier) row.querySelector('.relay-chat-message-meta').append(node('small', 'relay-chat-earlier', 'Earlier message'));
      row.append(node('p', 'relay-chat-body', text));
      const tray = node('div', 'relay-chat-reactions');
      const votes = reactions.map(() => new Set());
      const reactionButtons = reactions.map(([emoji, label], index) => {
        const element = button(emoji);
        element.setAttribute('aria-label', label);
        element.setAttribute('aria-pressed', 'false');
        element.addEventListener('click', () => {
          if (current !== active || !current.transport) return;
          const self = current.transport.id;
          const selected = !votes[index].has(self);
          updateReaction(current, { author, id, index, selected }, self);
          const target = conversation.startsWith('dm/') ? conversation.slice(3) : undefined;
          if (!target || current.peers.has(target)) {
            broadcast(current, { kind: 'reaction', author, id, index, selected, ...(target && { to: target }) }, target);
          }
        });
        tray.append(element);
        return element;
      });
      row.append(tray);
      current.messages.set(key, { votes, reactionButtons, row, conversation });
      if (current.messages.size > 300) {
        const oldest = current.messages.keys().next().value;
        current.messages.get(oldest).row.remove();
        current.messages.delete(oldest);
      }
      append(current, row, conversation);
      if (!isOwn && !earlier) {
        noteUnread(current, conversation);
        chime();
      }
    }

    function updateReaction(current, { author, id, index, selected }, reactor) {
      if (typeof author !== 'string' || typeof id !== 'string' || !Number.isInteger(index) ||
          index < 0 || index >= reactions.length || typeof selected !== 'boolean') return;
      const message = current.messages.get(`${author}/${id}`);
      if (!message) return;
      if (message.conversation.startsWith('dm/') && reactor !== current.transport?.id &&
          message.conversation !== dm(reactor)) return;
      const votes = message.votes[index];
      if (selected) votes.add(reactor);
      else votes.delete(reactor);
      const element = message.reactionButtons[index];
      element.textContent = votes.size ? `${reactions[index][0]} ${votes.size}` : reactions[index][0];
      element.setAttribute('aria-pressed', String(votes.has(current.transport?.id)));
    }

    function formatSize(size) {
      const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
      const power = size ? Math.min(units.length - 1, Math.floor(Math.log(size) / Math.log(1024))) : 0;
      return `${sizeFormat.format(size / 1024 ** power)} ${units[power]}`;
    }

    function fileCard(current, id, name, size, direction) {
      const own = direction === 'send';
      const person = current.peers.get(id)?.name || 'Guest';
      const row = messageRow(own ? current.name : person, own);
      const body = node('div', 'relay-chat-file');
      const detail = node('p', '', own ? `Waiting for ${person} to accept` : 'Accept to receive this file.');
      const controls = node('div', 'relay-chat-actions');
      const meter = node('progress');
      meter.max = 1;
      meter.value = 0;
      meter.hidden = true;
      meter.setAttribute('aria-label', own ? 'File upload progress' : 'File download progress');
      body.append(node('strong', '', name), node('small', '', formatSize(size)), meter, detail, controls);
      row.append(body);
      const file = { row, body, detail, controls, size, meter };
      current.files.set(`${direction}/${id}`, file);
      current.directChats.add(id);
      append(current, row, dm(id));
      if (!own) noteUnread(current, dm(id));
      return file;
    }

    function discardDownload(download) {
      URL.revokeObjectURL(download.url);
      void download.writer?.discard?.();
    }

    async function finishFile(current, id, direction, message, { blob, name, writer, integrity } = {}) {
      const key = `${direction}/${id}`;
      const file = current.files.get(key);
      if (!file || current !== active) {
        await writer?.abort().catch(() => {});
        return;
      }
      current.files.delete(key);
      file.meter.hidden = true;
      file.controls.replaceChildren();
      file.detail.textContent = message;
      if (direction === 'send') return;
      if (integrity && !integrity.verified) {
        file.detail.textContent = 'File verification failed.';
        await writer?.abort().catch(() => {});
        return;
      }
      if (writer?.commit) {
        try {
          await writer.commit();
          file.detail.textContent = 'Saved to disk · SHA-256 verified';
        } catch {
          file.detail.textContent = 'The browser could not save this file.';
        }
      } else if (blob && integrity?.verified) {
        const type = current.fileTools.previewType(name, blob.size);
        const url = URL.createObjectURL(type ? blob.slice(0, blob.size, type) : blob);
        current.downloads.push({ file, url, writer });
        const oldest = current.downloads.length > 8 && current.downloads.shift();
        if (oldest) {
          discardDownload(oldest);
          oldest.file.controls.replaceChildren();
          oldest.file.body.querySelector('img')?.remove();
          oldest.file.detail.textContent = 'Download expired in this tab.';
        }
        file.detail.textContent = 'Received · SHA-256 verified';
        if (type) {
          const image = node('img', 'relay-chat-image');
          image.alt = name;
          image.loading = 'lazy';
          image.src = url;
          image.addEventListener('error', () => image.remove(), { once: true });
          file.body.insertBefore(image, file.controls);
        }
        const download = node('a', 'relay-chat-button', 'Download');
        download.href = url;
        download.download = name;
        file.controls.append(download);
      }
    }

    async function acceptFile(current, id, file, name, size, options) {
      const transfer = current.transport?.transfer(id, 'receive');
      if (!transfer || file.accepting) return;
      file.accepting = true;
      const controls = [...file.controls.children];
      controls.forEach(control => { control.disabled = true; });
      try {
        const writer = await current.fileTools.receiveDestination(name, size, options);
        if (active !== current || current.files.get(`receive/${id}`) !== file) {
          await writer?.abort();
          return;
        }
        file.controls.replaceChildren();
        await transfer.accept(writer);
      } catch (error) {
        if (active !== current || current.files.get(`receive/${id}`) !== file) return;
        if (error.name !== 'AbortError') file.detail.textContent = error.message;
        file.controls.replaceChildren(...controls);
        controls.forEach(control => { control.disabled = false; });
        file.accepting = false;
      }
    }

    function clearAudio(peer) {
      if (peer.audio) {
        peer.audio.srcObject = null;
        peer.audio.remove();
        peer.audio = null;
      }
    }

    function syncVoice(current, id, peer) {
      if (!current.transport) return;
      const stream = current.stream;
      const call = current.call;
      const remoteCall = peer.voice === current.voice ? peer.call : null;
      if (stream && remoteCall && peer.sentTo !== remoteCall) {
        peer.sentTo = remoteCall;
        void current.transport.addAudio(stream, id, call).catch(() => {
          if (active !== current || current.call !== call || peer.sentTo !== remoteCall) return;
          peer.sentTo = null;
          report('Audio could not connect to a peer.');
        });
      } else if (stream && !remoteCall && peer.sentTo) {
        current.transport.removeAudio(stream, id);
        peer.sentTo = null;
      }
      if (!call || !remoteCall || peer.streamCall !== remoteCall) {
        clearAudio(peer);
        return;
      }
      if (!peer.audio) {
        const audio = node('audio');
        audio.autoplay = true;
        audio.muted = current.deafened;
        audio.srcObject = peer.remoteStream;
        get('audio').append(audio);
        peer.audio = audio;
        void audio.play().catch(() => { if (active === current && peer.audio === audio) get('play').hidden = false; });
      }
    }

    function stopVoice(current, announce = true) {
      const stream = current.stream;
      current.stream = null;
      current.call = null;
      current.voice = null;
      current.speaking = false;
      current.muted = false;
      current.deafened = false;
      current.stopMeter?.();
      current.stopMeter = undefined;
      for (const [id, peer] of current.peers) {
        if (stream && peer.sentTo) current.transport?.removeAudio(stream, id);
        peer.sentTo = null;
        clearAudio(peer);
      }
      stream?.getTracks().forEach(track => track.stop());
      get('mute').hidden = get('deafen').hidden = get('play').hidden = true;
      if (announce && current.transport) {
        profile(current);
        drawPeople(current);
      }
    }

    function meterVoice(current, stream) {
      try {
        audioContext ??= new AudioContext();
        void audioContext.resume().catch(() => {});
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        source.connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        let lastVoice = 0;
        const timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const level = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
          if (level > .025) lastVoice = performance.now();
          const speaking = !current.muted && performance.now() - lastVoice < 350 && lastVoice > 0;
          if (speaking === current.speaking) return;
          current.speaking = speaking;
          profile(current);
          drawVoice(current);
        }, 120);
        current.stopMeter = () => { clearInterval(timer); source.disconnect(); analyser.disconnect(); };
      } catch {}
    }

    function learnTopics(current, topics) {
      if (!Array.isArray(topics)) return;
      for (const topic of topics.slice(0, 16)) {
        if (typeof topic === 'string' && topicPattern.test(topic) && current.topics.size < 16) current.topics.add(topic);
      }
    }

    function callbacks(current) {
      return {
        join(id) {
          if (current !== active) return;
          current.peers.set(id, { name: current.names.get(id) || 'Guest' });
          greet(current, id);
          drawPeople(current);
        },
        leave(id) {
          const peer = current.peers.get(id);
          if (peer) clearAudio(peer);
          current.peers.delete(id);
          if (current !== active) return;
          for (const direction of ['send', 'receive']) void finishFile(current, id, direction, 'Peer disconnected.');
          drawPeople(current);
        },
        message(id, packet) {
          const peer = current.peers.get(id);
          if (current !== active || !peer || !packet) return;
          if (packet.kind === 'profile') {
            const name = typeof packet.name === 'string' && packet.name.trim().slice(0, 24) || 'Guest';
            const previousName = peer.name;
            const topicCount = current.topics.size;
            peer.name = name;
            current.names.set(id, peer.name);
            learnTopics(current, packet.topics);
            const call = typeof packet.call === 'string' && messagePattern.test(packet.call) ? packet.call : null;
            const voice = call ? (voiceChannels.includes(packet.voice) ? packet.voice : voiceChannels[0]) : null;
            const speaking = Boolean(packet.speaking);
            const changed = peer.call !== call || peer.voice !== voice || peer.muted !== Boolean(packet.muted);
            if (call !== peer.call) clearAudio(peer);
            peer.call = call;
            peer.voice = voice;
            peer.muted = Boolean(packet.muted);
            peer.speaking = speaking;
            syncVoice(current, id, peer);
            // Speaking updates need only refresh the cards.
            if (changed || previousName !== name || topicCount !== current.topics.size) drawPeople(current);
            else drawVoice(current);
          }
          if (packet.kind === 'channel') {
            learnTopics(current, [packet.topic]);
            drawPeople(current);
          }
          if ((packet.kind === 'text' || packet.kind === 'history') && typeof packet.id === 'string' && messagePattern.test(packet.id) &&
              typeof packet.text === 'string' && packet.text.trim() && packet.text.length <= messageLimit) {
            if (packet.kind === 'text' && packet.to === current.transport?.id && typeof packet.to === 'string') {
              current.directChats.add(id);
              addMessage(current, id, packet.id, packet.text, dm(id));
            } else if (packet.to === undefined) {
              const topic = packet.topic ?? 'general';
              learnTopics(current, [topic]);
              if (current.topics.has(topic)) addMessage(current, id, packet.id, packet.text, `room/${topic}`, packet.kind === 'history');
            }
          }
          if (packet.kind === 'reaction' && (packet.to === undefined || packet.to === current.transport?.id)) {
            updateReaction(current, packet, id);
          }
        },
        audio(id, stream, call) {
          const peer = current.peers.get(id);
          if (current !== active || !peer) return;
          peer.remoteStream = stream;
          peer.streamCall = call;
          syncVoice(current, id, peer);
        },
        fileReady(id, direction, ready) {
          const peer = current.peers.get(id);
          if (current !== active || !peer) return;
          if (direction === 'send') peer.fileReady = ready;
          if (!ready) void finishFile(current, id, direction, 'File connection closed.');
          drawPeople(current);
        },
        fileOffer(id, name, size) {
          if (current !== active) return;
          const file = fileCard(current, id, name, size, 'receive');
          const accept = button('Accept file');
          const decline = button('Decline');
          accept.addEventListener('click', () => void acceptFile(current, id, file, name, size));
          file.controls.append(accept);
          if (typeof window.showSaveFilePicker === 'function') {
            const save = button('Save to disk');
            save.addEventListener('click', () => void acceptFile(current, id, file, name, size, { saveDirectly: true }));
            file.controls.append(save);
          }
          decline.addEventListener('click', () => {
            void current.transport?.transfer(id, 'receive')?.reject();
            void finishFile(current, id, 'receive', 'Declined');
          });
          file.controls.append(decline);
          if (get('auto-images').checked && current.fileTools.previewType(name, size)) {
            void acceptFile(current, id, file, name, size, { preview: true });
          }
        },
        fileUpdate(id, direction, message) {
          const file = current.files.get(`${direction}/${id}`);
          if (file) file.detail.textContent = message;
        },
        fileProgress(id, direction, bytes, total) {
          const file = current.files.get(`${direction}/${id}`);
          if (!file || total <= 0) return;
          const now = performance.now();
          if (bytes < total && now - (file.lastProgress || 0) < 120) return;
          file.lastProgress = now;
          file.meter.hidden = false;
          file.meter.value = bytes / total;
          const transfer = current.transport?.transfer(id, direction);
          if (transfer?.canCancel && !file.controls.childElementCount) {
            const cancel = button('Cancel');
            cancel.addEventListener('click', () => { void transfer.cancel(); });
            file.controls.append(cancel);
          }
          file.started ??= now;
          const seconds = (now - file.started) / 1000;
          const speed = seconds > 1 ? bytes / seconds : 0;
          const remaining = speed && bytes < total ? ` · ${formatSize(speed)}/s · ${Math.ceil((total - bytes) / speed)} s left` : '';
          file.detail.textContent = `${formatSize(bytes)} of ${formatSize(total)}${remaining}`;
        },
        fileDone: (...args) => { void finishFile(current, ...args); },
        error(code) {
          if (current !== active) return;
          const messages = {
            'room-full': 'This room is full (8 people).',
            'decrypt-failed': 'A peer could not connect. Check that you entered the same room password.',
            'relay-failed': 'Public signaling relays are unavailable. Try again in a moment.',
            'peer-connect-failed': 'A direct connection could not be made. Try a different network.'
          };
          if (messages[code]) report(messages[code]);
        }
      };
    }

    function leave() {
      const current = active;
      if (!current) return;
      active = null;
      stopScanning();
      stopVoice(current, false);
      current.downloads.forEach(discardDownload);
      void current.transport?.close();
      timeline.replaceChildren(empty);
      empty.hidden = false;
      composer.value = '';
      inviteFallback.hidden = true;
      roomView.hidden = true;
      lobby.hidden = false;
      get('lobby-title').textContent = 'Talk in a room';
      get('create').hidden = false;
      showNavigation(false);
      report('');
      clearTimeout(copyTimer);
      get('invite').textContent = 'Copy invite';
      void startPairing();
    }

    async function openRoom(create) {
      if (active) return;
      if (typeof crypto.randomUUID !== 'function') { report('Open Relay Chat over HTTPS or localhost.'); return; }
      const password = lobby.elements.password.value;
      const parsed = create ? { code: crypto.randomUUID().replaceAll('-', '') } : parseInvite(lobby.elements.invite.value);
      if (!parsed) { report('Paste a valid invite link or room code.'); return; }
      if (parsed.protectedRoom && !password) { report('Enter the room password to join.'); lobby.elements.password.focus(); return; }
      const url = new URL(inviteUrl);
      url.hash = new URLSearchParams({ room: parsed.code, ...(password && { protected: '1' }) });
      const current = {
        name: nickname() || `Guest-${crypto.randomUUID().slice(0, 4)}`, invite: url.href, password,
        peers: new Map(), names: new Map(), directChats: new Set(), topics: new Set(['general', 'off-topic']),
        conversation: 'room/general', drafts: new Map(), unread: new Map(),
        messages: new Map(), files: new Map(), downloads: [], publicHistory: []
      };
      closePairing();
      active = current;
      get('name').value = current.name;
      get('history').checked = false;
      roomView.hidden = false;
      lobby.hidden = true;
      lobby.elements.password.value = '';
      get('call').disabled = true;
      drawPeople(current);
      report('Connecting to public relays…');
      try {
        const [{ connectChat }, fileTools] = await Promise.all([import(roomUrl), import(filesUrl)]);
        if (active !== current) return;
        current.fileTools = fileTools;
        const transport = await connectChat({ code: parsed.code, password, callbacks: callbacks(current) });
        if (active !== current) { await transport.close(); return; }
        current.transport = transport;
        for (const id of current.peers.keys()) greet(current, id);
        drawPeople(current);
        if (status.textContent === 'Connecting to public relays…') report('');
        get('name').focus({ preventScroll: true });
      } catch {
        if (active !== current) return;
        leave();
        report('Could not start the room. Open the tool over HTTPS and try again.');
      }
    }

    get('create').addEventListener('click', () => void openRoom(true), options);
    lobby.addEventListener('submit', event => {
      event.preventDefault();
      void openRoom(false);
    }, options);
    get('nav').addEventListener('click', () => showNavigation(roomView.dataset.navigationOpen !== 'true'), options);
    get('voice-current').addEventListener('click', () => { if (active?.voice) showVoice(active, active.voice); }, options);
    get('identity').addEventListener('submit', event => {
      event.preventDefault();
      if (!active) return;
      const name = get('name').value.trim().slice(0, 24);
      if (!name) return;
      active.name = name;
      try { localStorage.setItem('relay-chat-name', name); } catch {}
      profile(active);
      drawPeople(active);
    }, options);

    get('channel-form').addEventListener('submit', event => {
      event.preventDefault();
      const current = active;
      if (!current) return;
      const field = get('channel-name');
      const topic = field.value.trim().toLowerCase().replace(/\s+/g, '-');
      if (!topicPattern.test(topic)) { report('Use letters, numbers, and hyphens for the channel name.'); return; }
      if (!current.topics.has(topic) && current.topics.size >= 16) { report('This room already has 16 channels.'); return; }
      current.topics.add(topic);
      broadcast(current, { kind: 'channel', topic });
      field.value = '';
      report('');
      selectConversation(current, `room/${topic}`);
      if (!composer.disabled) composer.focus();
    }, options);

    function closePairing() {
      pairController?.abort();
      pairController = undefined;
      pendingInvitation = null;
      get('pair-panel').hidden = true;
      get('pair').hidden = false;
    }

    get('pair').addEventListener('click', async () => {
      if (pairController) return;
      const controller = new AbortController();
      pairController = controller;
      get('pair-panel').hidden = false;
      get('pair').hidden = true;
      get('pair-accept').hidden = true;
      get('pair-status').textContent = 'Preparing pairing code…';
      try {
        const { newPairingCode, receiveRoomInvite } = await import(pairingUrl);
        if (controller.signal.aborted) return;
        const token = newPairingCode(get('pair-qr'));
        get('pair-token').value = token;
        get('pair-status').textContent = 'Waiting for your phone…';
        const invitation = await receiveRoomInvite(token, controller.signal);
        if (controller.signal.aborted) return;
        if (!parseInvite(invitation.url)) throw new Error('The phone sent an invalid room invitation.');
        pendingInvitation = invitation;
        get('pair-accept').hidden = false;
        get('pair-status').textContent = 'The phone invited this PC to its room.';
      } catch (error) {
        if (!controller.signal.aborted) get('pair-status').textContent = error.message || 'Could not pair with the phone.';
      }
    }, options);
    get('pair-close').addEventListener('click', closePairing, options);
    get('pair-accept').addEventListener('click', () => {
      if (!pendingInvitation) return;
      lobby.elements.invite.value = pendingInvitation.url;
      lobby.elements.password.value = pendingInvitation.password;
      void openRoom(false);
    }, options);

    function stopScanning() {
      scanController?.abort();
      scanController = undefined;
      sendingPair = false;
      scanned.clear();
      get('scan-panel').hidden = true;
      get('scan').textContent = 'Add PCs';
      get('scan').setAttribute('aria-expanded', 'false');
    }

    async function addPC(token) {
      const current = active;
      const controller = scanController;
      if (!current || !controller || sendingPair || scanned.has(token)) return;
      sendingPair = true;
      scanned.add(token);
      get('scan-status').textContent = 'Contacting the PC…';
      try {
        const { sendRoomInvite } = await import(pairingUrl);
        if (controller.signal.aborted) return;
        await sendRoomInvite(token, { url: current.invite, password: current.password }, controller.signal);
        if (!controller.signal.aborted) {
          get('scan-status').textContent = 'Invite delivered. Confirm on the PC, or scan the next code.';
          get('scan-token').value = '';
        }
      } catch (error) {
        if (!controller.signal.aborted) get('scan-status').textContent = error.message || 'Could not contact the PC.';
      } finally {
        if (scanController === controller) sendingPair = false;
      }
    }

    get('scan').addEventListener('click', async () => {
      if (scanController) { stopScanning(); return; }
      const controller = new AbortController();
      scanController = controller;
      get('scan-panel').hidden = false;
      get('scan').textContent = 'Done adding PCs';
      get('scan').setAttribute('aria-expanded', 'true');
      get('scan-status').textContent = 'Point your camera at a PC pairing code.';
      try {
        const { scanPairingCodes } = await import(pairingUrl);
        if (!controller.signal.aborted) await scanPairingCodes(get('scan-video'), controller.signal, addPC);
      } catch {
        if (!controller.signal.aborted) get('scan-status').textContent = 'Camera unavailable. Paste the PC pairing code instead.';
      }
    }, options);
    get('send-pair').addEventListener('click', async () => {
      const { readPairingCode } = await import(pairingUrl);
      const token = readPairingCode(get('scan-token').value);
      if (token) {
        if (!sendingPair) scanned.delete(token);
        void addPC(token);
      } else get('scan-status').textContent = 'Enter a valid PC pairing code.';
    }, options);

    get('invite').addEventListener('click', async () => {
      const current = active;
      if (!current) return;
      try {
        await navigator.clipboard.writeText(current.invite);
        if (active !== current) return;
        clearTimeout(copyTimer);
        get('invite').textContent = 'Copied!';
        copyTimer = setTimeout(() => { get('invite').textContent = 'Copy invite'; }, 2000);
      } catch {
        if (active !== current) return;
        const field = get('invite-text');
        inviteFallback.hidden = false;
        field.value = current.invite;
        field.focus();
        field.select();
      }
    }, options);
    get('leave').addEventListener('click', () => { leave(); lobby.elements.name.focus(); }, options);
    get('compose').addEventListener('submit', async event => {
      event.preventDefault();
      const current = active;
      const transport = current?.transport;
      const draft = composer.value;
      const text = draft.trim();
      const target = current && selectedPeer(current);
      if (!transport || !current.peers.size || (target && !current.peers.has(target)) || !text || current.sending) return;
      current.sending = true;
      const id = crypto.randomUUID();
      const conversation = current.conversation;
      const route = target ? { to: target } : { topic: conversation.slice(5) };
      try {
        await transport.send({ kind: 'text', id, text, ...route }, target);
        if (active !== current) return;
        if (target) current.directChats.add(target);
        addMessage(current, transport.id, id, text, conversation);
        if (current.conversation === conversation && composer.value === draft) composer.value = '';
        else if (current.drafts.get(conversation) === draft) current.drafts.delete(conversation);
      } catch {
        if (active === current) report('Message could not be sent. Try again.');
      } finally {
        current.sending = false;
      }
    }, options);
    get('attach').addEventListener('click', () => showAttach(attachPanel.hidden), options);
    get('pick').addEventListener('click', () => get('file').click(), options);
    get('file').addEventListener('change', event => {
      const [file] = event.target.files;
      event.target.value = '';
      const current = active;
      const id = recipient.value;
      const transfer = current?.transport?.transfer(id, 'send');
      if (!file) return;
      if (!transfer || transfer.busy) { report('Wait for your current upload to this person to finish.'); return; }
      fileCard(current, id, file.name, file.size, 'send');
      selectConversation(current, dm(id));
      report('');
      void transfer.offer(file);
    }, options);

    get('call').addEventListener('click', async () => {
      const current = active;
      if (!current?.transport) return;
      if (current.stream) { stopVoice(current); return; }
      const control = get('call');
      control.disabled = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (current !== active) { stream.getTracks().forEach(track => track.stop()); return; }
        current.stream = stream;
        current.call = crypto.randomUUID();
        current.muted = false;
        control.textContent = 'Leave audio';
        const mute = get('mute');
        mute.hidden = false;
        mute.textContent = 'Mute';
        mute.setAttribute('aria-pressed', 'false');
        const deafen = get('deafen');
        deafen.hidden = false;
        deafen.textContent = 'Deafen';
        deafen.setAttribute('aria-pressed', 'false');
        profile(current);
        for (const [id, peer] of current.peers) syncVoice(current, id, peer);
        drawPeople(current);
        report('');
        for (const track of stream.getAudioTracks()) track.addEventListener('ended', () => {
          if (active === current && current.stream === stream) stopVoice(current);
        }, { once: true });
      } catch {
        if (active === current) report('Could not access your microphone. Check browser permissions.');
      } finally {
        if (active === current) control.disabled = false;
      }
    }, options);
    get('mute').addEventListener('click', () => {
      const current = active;
      if (!current?.stream) return;
      current.muted = !current.muted;
      for (const track of current.stream.getAudioTracks()) track.enabled = !current.muted;
      get('mute').setAttribute('aria-pressed', String(current.muted));
      get('mute').textContent = current.muted ? 'Unmute' : 'Mute';
      profile(current);
      drawPeople(current);
    }, options);
    get('deafen').addEventListener('click', () => {
      if (!active?.stream) return;
      active.deafened = !active.deafened;
      get('deafen').setAttribute('aria-pressed', String(active.deafened));
      get('deafen').textContent = active.deafened ? 'Listen' : 'Deafen';
      for (const peer of active.peers.values()) if (peer.audio) peer.audio.muted = active.deafened;
    }, options);
    get('play').addEventListener('click', async () => {
      const audio = [...get('audio').querySelectorAll('audio')];
      const results = await Promise.allSettled(audio.map(element => element.play()));
      get('play').hidden = results.every(result => result.status === 'fulfilled');
    }, options);
    window.addEventListener('pagehide', event => {
      closePairing();
      stopScanning();
      if (!event.persisted) leave();
      else if (active) stopVoice(active);
    }, options);
    return () => {
      events.abort();
      closePairing();
      leave();
      if (audioContext) void audioContext.close().catch(() => {});
    };
  }

  window.portfolioTools.set('relay-chat', {
    title: 'Relay Chat',
    description: 'Chat, react, share files, and talk in peer-to-peer invite rooms.',
    pageClass: 'relay-chat-page',
    render,
    mount
  });
})();
