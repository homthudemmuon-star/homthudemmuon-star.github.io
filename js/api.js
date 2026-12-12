/* Nối với Apps Script. Trang này là tĩnh — mọi phép kiểm thật nằm ở máy chủ. */
var MAY_CHU = {
  thu:  'https://script.google.com/macros/s/AKfycbxcFbne0A2p80mqOR7mMirxR09HapTNAeEdA9ILF2PHwXFoO4atTuAnRk6R9TPzot36Sg/exec',
  that: 'https://script.google.com/macros/s/AKfycbyrSnMwZqGNXYJDXRMWOJ_jjOm16Fxxo-a8me1zer0h7F_1mUBZA9PQpPeaMG4zMAP9qQ/exec'
};

function urlMayChu() {
  var q = new URLSearchParams(location.search).get('may_chu');
  if (q && MAY_CHU[q]) return MAY_CHU[q];
  return MAY_CHU.that || MAY_CHU.thu;
}

/**
 * Gọi máy chủ. Content-Type text/plain để không sinh preflight CORS —
 * Apps Script không cho đặt header trả về, nên một preflight là hỏng hẳn.
 *
 * Lần gọi đầu sau một lúc im lặng tốn ~4 giây (Apps Script nạp lại script),
 * nên hạn chờ để rộng và màn hình phải nói "đang gửi" chứ không đứng im.
 */
function goi(hanhDong, thamSo, hanChoMs) {
  var than = Object.assign({ hanh_dong: hanhDong, the_may: theMay() }, thamSo || {});
  var bo = new AbortController();
  var dongHo = setTimeout(function () { bo.abort(); }, hanChoMs || 25000);
  return fetch(urlMayChu(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(than),
    signal: bo.signal,
    redirect: 'follow'
  }).then(function (r) {
    clearTimeout(dongHo);
    return r.text().then(function (chu) {
      var d;
      try { d = JSON.parse(chu); }
      catch (e) { throw new Error('May chu tra ve khong phai JSON (HTTP ' + r.status + ')'); }
      if (!d.ok) throw new Error(d.loi || 'Máy chủ từ chối yêu cầu.');
      return d.du_lieu;
    });
  }).catch(function (e) {
    clearTimeout(dongHo);
    if (e.name === 'AbortError') throw new Error('Mạng chậm quá, máy chủ chưa trả lời kịp. Em thử lại nhé.');
    // TypeError của fetch nghĩa là chưa tới được máy chủ: mất mạng, hoặc
    // mạng chặn. Không bao giờ để chữ "Failed to fetch" hiện ra màn của em.
    if (e instanceof TypeError) throw new Error('Chưa nối được tới máy chủ. Em kiểm tra mạng rồi thử lại nhé.');
    throw e;
  });
}

/** Thẻ máy: chuỗi ngẫu nhiên để đếm trần gửi. Không phải danh tính của em —
 *  máy chủ không biết nó là ai, và em xoá dữ liệu trình duyệt là có thẻ mới. */
function theMay() {
  var t = localStorage.getItem('tdm_the_may');
  if (!t) { t = chuoiNgauNhien(16); localStorage.setItem('tdm_the_may', t); }
  return t;
}

function chuoiNgauNhien(n) {
  var bo = 'abcdefghijklmnopqrstuvwxyz0123456789', ra = '';
  var so = new Uint32Array(n);
  (window.crypto || window.msCrypto).getRandomValues(so);
  for (var i = 0; i < n; i++) ra += bo.charAt(so[i] % bo.length);
  return ra;
}
