'use strict';

const pdfButton = document.getElementById('share-pdf');
const textButton = document.getElementById('share-text');
const status = document.getElementById('status');
let samplePdf;

async function share(label, data) {
  if (typeof navigator.share !== 'function') {
    status.textContent = label + ' · 当前环境无法启动系统分享';
    return;
  }
  pdfButton.disabled = textButton.disabled = true;
  status.textContent = label + ' · 正在打开分享菜单';
  try {
    if (navigator.canShare && !navigator.canShare(data)) {
      status.textContent = label + ' · 当前环境不支持这种分享内容';
      return;
    }
    await navigator.share(data);
    status.textContent = label + ' · 分享菜单已返回';
  } catch (error) {
    status.textContent = label + ' · ' + (error.name === 'AbortError' ? '已取消或中断' : error.name);
  } finally {
    pdfButton.disabled = !samplePdf;
    textButton.disabled = false;
  }
}

pdfButton.onclick = () => share('A', { files: [samplePdf] });
textButton.onclick = () => share('C', { text: 'Midianji WeChat share test. No private data.' });

fetch('wechat-share-sample.pdf')
  .then(response => {
    if (!response.ok || !/^application\/pdf\b/i.test(response.headers.get('Content-Type') || '')) throw new Error('PDF unavailable');
    return response.blob();
  })
  .then(blob => {
    samplePdf = new File([blob], 'wechat-share-sample.pdf', { type: 'application/pdf' });
    pdfButton.disabled = false;
  })
  .catch(() => { status.textContent = 'PDF 载入失败，请联网刷新后重试'; });
