'use strict';

const status = document.getElementById('status');
const read = document.getElementById('read-book');
const paste = document.getElementById('paste-book');
const share = document.getElementById('share-book');
const ticket = location.hash.slice(1);
const lifetime = 10 * 60 * 1000;
let file;
let expires;

function start() {
  if (!/^[a-f0-9]{32}$/.test(ticket)) {
    status.textContent = '请先在密电机中点击「去 Safari 分享」';
    return;
  }
  if (/MicroMessenger/i.test(navigator.userAgent)) {
    status.textContent = '请点微信右上角「···」→「在浏览器打开」，在 Safari 继续';
    return;
  }
  history.replaceState(null, '', location.pathname);
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    status.textContent = '请在 Safari 浏览器打开分享页';
    return;
  }
  read.hidden = false;
  status.textContent = '读取本次密码本。如有系统提示，请选「粘贴」';
}

function accept(raw) {
  if (typeof raw !== 'string' || raw.length > 20000) throw new Error();
  const data = JSON.parse(raw);
  const remaining = data.expires - Date.now();
  if (data.midianjiSafari !== 1 || data.ticket !== ticket || !Number.isSafeInteger(data.expires) || remaining <= 0 || remaining > lifetime ||
      typeof data.raw !== 'string' || data.raw.length > 8192 || typeof data.filename !== 'string' ||
      data.filename.length > 140 || !/\.itbook\.txt$/i.test(data.filename) || /[<>:"/\\|?*\u0000-\u001f]/.test(data.filename)) throw new Error();
  const candidate = new File([data.raw], data.filename, {type:'text/plain'});
  if (!navigator.canShare({files:[candidate]})) throw new Error();
  file = candidate;
  expires = data.expires;
  paste.value = '';
  read.hidden = paste.hidden = true;
  share.hidden = false;
  status.textContent = '已读取密码本，请点「分享文件」，再选微信好友';
}

read.onclick = async () => {
  read.disabled = true;
  try {
    accept(await navigator.clipboard.readText());
  } catch {
    paste.hidden = false;
    status.textContent = '未读到本次密码本，可长按下方粘贴，或回密电机重新发起';
  } finally {
    read.disabled = false;
  }
};

paste.onpaste = event => {
  event.preventDefault();
  try {
    accept(event.clipboardData.getData('text/plain'));
  } catch {
    status.textContent = '剪贴板内容不匹配或已过期，请回密电机重新发起';
  }
};

share.onclick = async () => {
  if (!file || Date.now() >= expires) {
    file = null;
    share.hidden = true;
    status.textContent = '本次分享已过期，请回密电机重新发起';
    return;
  }
  share.disabled = true;
  try {
    await navigator.share({files:[file]});
    status.textContent = '已交给系统分享，请在微信中确认发送结果';
  } catch {
    status.textContent = '分享未完成，可再点「分享文件」';
  } finally {
    share.disabled = false;
  }
};
window.addEventListener('pagehide', () => {
  file = null;
  paste.value = '';
  share.hidden = true;
});

start();
