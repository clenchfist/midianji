'use strict';

const example = JSON.stringify({
  format: 'INFO-TRANSLATOR-BOOK',
  v: 1,
  name: '文件分享测试',
  id: '0000000000000000',
  seed: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  checksum: '0'.repeat(64),
}, null, 2);

const status = document.getElementById('status');
const buttons = [...document.querySelectorAll('button[data-name]')];
for (const button of buttons) {
  button.onclick = async () => {
    const name = button.dataset.name;
    const file = new File([example], name, { type: 'text/plain' });
    const data = { files: [file] };
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || !navigator.canShare(data)) {
      status.textContent = '当前浏览器无法分享 ' + name;
      return;
    }
    for (const control of buttons) control.disabled = true;
    status.textContent = '正在打开分享菜单：' + name;
    try {
      await navigator.share(data);
      status.textContent = '分享菜单已返回，请以微信好友列表或聊天结果为准';
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? '分享已取消或中断' : '系统返回 ' + error.name;
    } finally {
      for (const control of buttons) control.disabled = false;
    }
  };
}
