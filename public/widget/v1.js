(function () {
    'use strict';
    var script = document.currentScript;
    if (!script || !script.src) return;
    var host = new URL(script.src).origin;
    var existing = window.AiSaasWidget;
    if (existing && existing.version === 1) {
        if (script.dataset.botId) existing.mount({ botId: script.dataset.botId });
        return;
    }
    var instances = new Map();
    function mount(options) {
        var botId = options && options.botId;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(botId || '')) return Promise.reject(new Error('Invalid chatbot ID.'));
        if (instances.has(botId)) return instances.get(botId).promise;
        var state = { disposed: false, cleanup: function () {}, promise: null };
        instances.set(botId, state);
        state.promise = (async function () {
            var response = await fetch(host + '/api/public-chat/' + botId + '/config?origin=' + encodeURIComponent(location.origin), { credentials: 'omit', cache: 'no-store' });
            if (!response.ok) throw new Error('Chatbot is not available on this website.');
            var config = (await response.json()).data;
            if (state.disposed) return;
            if (!config || !config.available) throw new Error('Chatbot is offline.');
            var widget = config.widget;
            var nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
            var root = document.createElement('div');
            root.id = 'ai-chat-' + botId;
            var shadow = root.attachShadow({ mode: 'open' });
            var style = document.createElement('style');
            style.textContent = ':host{all:initial;font-family:system-ui,sans-serif}button{font:600 14px system-ui;cursor:pointer;border:0;box-shadow:0 6px 24px #0002}button:focus-visible{outline:3px solid #7aa2ff;outline-offset:4px}.launch{position:fixed;z-index:2147483000;border-radius:999px;padding:16px 20px;max-width:min(300px,calc(100vw - 32px));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}.panel{position:fixed;z-index:2147483001;width:390px;max-width:calc(100vw - 24px);height:600px;max-height:calc(100dvh - 110px);border-radius:16px;background:white;box-shadow:0 12px 64px #0003;overflow:hidden}.panel[hidden]{display:none}iframe{border:0;width:100%;height:100%;display:block}.status{position:absolute;inset:0;display:grid;place-items:center;background:#fff;color:#263247;font:14px system-ui;padding:20px;text-align:center}.status[hidden]{display:none}@media(max-width:480px){.panel{inset:0!important;width:100vw;max-width:none;height:100dvh;max-height:none;border-radius:0}}';
            var button = document.createElement('button');
            button.className = 'launch';
            button.type = 'button';
            button.textContent = String(widget.launcherLabel || 'Chat with us').slice(0, 80);
            button.setAttribute('aria-label', button.textContent);
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-controls', 'panel');
            var color = /^#[0-9a-f]{6}$/i.test(config.appearance.accent) ? config.appearance.accent : '#4361ee';
            button.style.backgroundColor = color;
            var side = widget.position === 'left' ? 'left' : 'right';
            var x = Math.max(12, Math.min(120, Number(widget.offsetX) || 20));
            var y = Math.max(12, Math.min(120, Number(widget.offsetY) || 20));
            button.style[side] = x + 'px';
            button.style.bottom = y + 'px';
            var panel = document.createElement('div');
            panel.id = 'panel'; panel.className = 'panel'; panel.hidden = true;
            panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', config.name);
            panel.style[side] = x + 'px'; panel.style.bottom = (y + 72) + 'px';
            if (widget.size === 'compact') { panel.style.width = '350px'; panel.style.height = '520px'; }
            var frame = document.createElement('iframe');
            frame.title = config.name + ' chat';
            frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
            frame.referrerPolicy = 'no-referrer';
            var status = document.createElement('div'); status.className = 'status'; status.textContent = 'Connecting to your assistant…';status.setAttribute('role','status');
            panel.append(frame, status); shadow.append(style, panel, button);
            var opened = false, loaded = false, timeout;
            function close() { opened = false; panel.hidden = true; button.setAttribute('aria-expanded', 'false'); button.focus(); }
            function receive(event) {
                var d = event.data;
                if (event.origin !== host || event.source !== frame.contentWindow || !d || d.protocol !== 'ai-chat-v1' || d.botId !== botId || d.nonce !== nonce) return;
                if (d.type === 'ready') {
                    clearTimeout(timeout); status.hidden = true;
                    frame.contentWindow.postMessage({ protocol: 'ai-chat-v1', type: 'init', botId: botId, nonce: nonce }, host);
                    if (opened) frame.focus();
                }
                if (d.type === 'close') close();
            }
            function escape(event) { if (opened && event.key === 'Escape') close(); }
            button.addEventListener('click', function () {
                if (opened) { close(); return; }
                opened = true; panel.hidden = false; button.setAttribute('aria-expanded', 'true');
                if (!loaded) {
                    loaded = true;
                    frame.src = host + '/embed/' + botId + '?parent=' + encodeURIComponent(location.origin) + '&nonce=' + nonce;
                    timeout = setTimeout(function () { status.textContent = 'Unable to connect. Please try again later.'; }, 20000);
                } else frame.focus();
            });
            window.addEventListener('message', receive);
            window.addEventListener('keydown', escape);
            state.cleanup = function () { clearTimeout(timeout);window.removeEventListener('message',receive);window.removeEventListener('keydown',escape);root.remove(); };
            if (state.disposed) { state.cleanup();return; }
            (options.container || document.body).append(root);
            return { unmount: function () { unmount(botId); } };
        })().catch(function (error) { state.cleanup(); if (instances.get(botId) === state) instances.delete(botId);throw error; });
        return state.promise;
    }
    function unmount(botId) { var state = instances.get(botId);if (!state) return;state.disposed = true;state.cleanup();instances.delete(botId); }
    window.AiSaasWidget = { version: 1, mount: mount, unmount: unmount };
    if (script.dataset.botId) {
        var start = function () { mount({ botId: script.dataset.botId }).catch(function () {}); };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded',start,{ once:true });
    }
})();
