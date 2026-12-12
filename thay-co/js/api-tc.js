/* Nối Bàn tư vấn với API. Khác api.js của em một chỗ: ở đây cần giữ phiên,
   và cần đọc được cờ het_phien / xung_dot nên trả cả gói, không ném lỗi. */
var MAY_CHU_TC = {
  thu:  'https://script.google.com/macros/s/AKfycbxcFbne0A2p80mqOR7mMirxR09HapTNAeEdA9ILF2PHwXFoO4atTuAnRk6R9TPzot36Sg/exec',
  that: 'https://script.google.com/macros/s/AKfycbyrSnMwZqGNXYJDXRMWOJ_jjOm16Fxxo-a8me1zer0h7F_1mUBZA9PQpPeaMG4zMAP9qQ/exec'
};

function urlTc() {
  var q = new URLSearchParams(location.search).get('may_chu');
  if (q && MAY_CHU_TC[q]) return MAY_CHU_TC[q];
  return MAY_CHU_TC.that || MAY_CHU_TC.thu;
}

/**
 * Thẻ máy: chuỗi ngẫu nhiên trong localStorage, dùng cho "nhớ máy 30 ngày".
 * Không phải thứ nhận ra người — nó chỉ nói "vẫn cái máy lần trước".
 */
function theMayTc() {
  var k = 'tdm_tc_the_may';
  var v = localStorage.getItem(k);
  if (!v) {
    v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
    localStorage.setItem(k, v);
  }
  return v;
}

var Phien = {
  doc: function () { try { return JSON.parse(sessionStorage.getItem('tdm_tc_phien') || 'null'); } catch (e) { return null; } },
  ghi: function (d) { sessionStorage.setItem('tdm_tc_phien', JSON.stringify(d)); },
  xoa: function () { sessionStorage.removeItem('tdm_tc_phien'); }
};

/** Trả về { ok, du_lieu | loi, het_phien… }. Không bao giờ ném — trừ khi mất mạng. */
function goiTc(hanhDong, thamSo, hanChoMs) {
  var p = Phien.doc();
  var than = Object.assign({ hanh_dong: hanhDong, the_may: theMayTc() }, thamSo || {});
  if (p && p.phien) than.phien = p.phien;
  var bo = new AbortController();
  var dongHo = setTimeout(function () { bo.abort(); }, hanChoMs || 30000);
  return fetch(urlTc(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(than),
    signal: bo.signal,
    redirect: 'follow'
  }).then(function (r) {
    clearTimeout(dongHo);
    return r.text();
  }).then(function (chu) {
    try { return JSON.parse(chu); }
    catch (e) { return { ok: false, loi: 'Máy chủ trả về thứ không đọc được.' }; }
  }).catch(function (e) {
    clearTimeout(dongHo);
    return { ok: false, loi: e.name === 'AbortError'
      ? 'Máy chủ lâu quá không trả lời. Thầy/cô thử lại.'
      : 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.' };
  });
}
