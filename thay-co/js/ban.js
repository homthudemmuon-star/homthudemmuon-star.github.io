/* Màn hình Bàn tư vấn. Mọi luật thật nằm ở máy chủ — ở đây chỉ là cái khoá
   thứ nhất, để thầy cô biết ngay chứ không phải chờ một vòng gọi. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var CAC_MAN = ['man-dang-nhap', 'man-otp', 'man-doi-mk', 'man-ds', 'man-thu'];
  var MUC_KHAN = 'Khẩn', MUC_UU_TIEN = 'Ưu tiên';
  var NHOM_LOC = [
    ['tat_ca', 'Tất cả'], ['khan_chua_xu_ly', 'Khẩn chưa xử lý'], ['chua_ai_nhan', 'Chưa ai nhận'],
    ['dang_viet', 'Đang viết'], ['da_hoi_am', 'Đã hồi âm'], ['cho_duyet', 'Chờ duyệt'], ['xin_xoa', 'Em xin xoá']
  ];

  var trangThai = { loc: 'tat_ca', tim: '', veTam: '', thu: null, mau: [] };

  /* ───── nền sáng/tối ───── */
  var nen = localStorage.getItem('tdm_tc_nen') || 'sang';
  document.documentElement.setAttribute('data-nen', nen);
  $('nut-nen').onclick = function () {
    nen = nen === 'sang' ? 'toi' : 'sang';
    document.documentElement.setAttribute('data-nen', nen);
    localStorage.setItem('tdm_tc_nen', nen);
  };

  function di(man) {
    CAC_MAN.forEach(function (m) { $(m).hidden = (m !== man); });
    var tieu = $(man).querySelector('h1, h2');
    if (tieu) { tieu.setAttribute('tabindex', '-1'); tieu.focus(); }
  }

  function baoLoi(oId, chu) {
    var o = $(oId);
    o.textContent = chu || '';
    o.hidden = !chu;
  }

  function el(the, lop, chu) {
    var e = document.createElement(the);
    if (lop) e.className = lop;
    if (chu !== undefined) e.textContent = chu;
    return e;
  }

  function khiHetPhien(d) {
    if (d && d.het_phien) { Phien.xoa(); veDangNhap('Phiên đã hết. Thầy/cô đăng nhập lại.'); return true; }
    return false;
  }

  function veDangNhap(loi) {
    $('thanh').hidden = true;
    di('man-dang-nhap');
    baoLoi('loi-dang-nhap', loi || '');
  }

  /* ───── đăng nhập ───── */
  $('form-dang-nhap').onsubmit = function (e) {
    e.preventDefault();
    var nut = $('nut-dang-nhap');
    nut.disabled = true; nut.textContent = 'Đang kiểm…';
    baoLoi('loi-dang-nhap', '');
    goiTc('dang_nhap', { email: $('o-email').value.trim(), mat_khau: $('o-mat-khau').value })
      .then(function (d) {
        nut.disabled = false; nut.textContent = 'Đăng nhập';
        if (!d.ok) return baoLoi('loi-dang-nhap', d.loi);
        var du = d.du_lieu;
        if (du.can_otp) { trangThai.veTam = du.ve_tam; $('o-otp').value = ''; return di('man-otp'); }
        vaoLam(du);
      });
  };

  $('nut-huy-otp').onclick = function () { veDangNhap(''); };

  $('form-otp').onsubmit = function (e) {
    e.preventDefault();
    var nut = $('nut-otp');
    nut.disabled = true; nut.textContent = 'Đang kiểm…';
    baoLoi('loi-otp', '');
    goiTc('xac_thuc_otp', {
      ve_tam: trangThai.veTam,
      otp: $('o-otp').value.trim(),
      nho_may: $('o-nho-may').checked ? 'CO' : 'KHONG'
    }).then(function (d) {
      nut.disabled = false; nut.textContent = 'Vào';
      if (!d.ok) return baoLoi('loi-otp', d.loi);
      vaoLam(d.du_lieu);
    });
  };

  function vaoLam(du) {
    Phien.ghi({ phien: du.phien, vai: du.vai, but_danh: du.but_danh });
    $('o-mat-khau').value = '';
    $('thanh').hidden = false;
    $('toi-la').textContent = du.but_danh + ' · ' + du.vai;
    if (du.doi_mat_khau) return di('man-doi-mk');
    napDs();
  }

  $('form-doi-mk').onsubmit = function (e) {
    e.preventDefault();
    baoLoi('loi-doi-mk', '');
    goiTc('doi_mat_khau', { mat_khau_cu: $('o-mk-cu').value, mat_khau_moi: $('o-mk-moi').value })
      .then(function (d) {
        if (khiHetPhien(d)) return;
        if (!d.ok) return baoLoi('loi-doi-mk', d.loi);
        $('o-mk-cu').value = $('o-mk-moi').value = '';
        napDs();
      });
  };

  $('nut-thoat').onclick = function () {
    goiTc('thoat', {}).then(function () { Phien.xoa(); veDangNhap(''); });
  };

  /* ───── danh sách ───── */
  function napDs() {
    di('man-ds');
    $('bang-thu').textContent = '';
    $('ds-trong').hidden = true;
    var dangTai = el('p', 'mo', 'Đang tải danh sách…');
    $('bang-thu').appendChild(dangTai);
    goiTc('ds_thu', { loc: trangThai.loc, tim: trangThai.tim }).then(function (d) {
      if (khiHetPhien(d)) return;
      if (!d.ok) { $('bang-thu').textContent = ''; $('bang-thu').appendChild(el('p', 'loi', d.loi)); return; }
      veLoc(d.du_lieu.dem);
      veBang(d.du_lieu.thu);
    });
  }

  function veLoc(dem) {
    var o = $('loc');
    o.textContent = '';
    NHOM_LOC.forEach(function (n) {
      var b = el('button', 'chip');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(trangThai.loc === n[0]));
      b.appendChild(document.createTextNode(n[1]));
      var s = el('span', 'dem', String(dem[n[0]] === undefined ? 0 : dem[n[0]]));
      b.appendChild(s);
      b.onclick = function () { trangThai.loc = n[0]; napDs(); };
      o.appendChild(b);
    });
  }

  function lopMuc(muc) {
    return 'muc' + (muc === MUC_KHAN ? ' khan' : muc === MUC_UU_TIEN ? ' uu-tien' : '');
  }

  function veBang(ds) {
    var o = $('bang-thu');
    o.textContent = '';
    $('ds-trong').hidden = ds.length > 0;
    ds.forEach(function (t) {
      var b = el('button', 'the-thu');
      b.type = 'button';
      b.appendChild(el('span', lopMuc(t.muc), t.muc));
      b.appendChild(el('span', 'ma', t.ma_thu));
      b.appendChild(el('span', 'mo nho', gioVn(t.luc_gui)));
      var d2 = el('div', 'dong2');
      var manh = [t.trang_thai, t.chu_de_nhan, t.tam_trang_nhan];
      if (t.nguoi_xu_ly) manh.push('👤 ' + t.nguoi_xu_ly);
      if (t.so_hoi_am) manh.push(t.so_hoi_am + ' hồi âm');
      d2.textContent = manh.filter(Boolean).join(' · ');
      if (t.nguon_la) d2.appendChild(el('span', 'co', ' chờ duyệt'));
      if (t.xin_xoa) d2.appendChild(el('span', 'co', ' em xin xoá'));
      if (t.luong_bao_ve) d2.appendChild(el('span', 'co', ' luồng bảo vệ'));
      if (t.thu_gia) d2.appendChild(el('span', 'co', ' thư thử'));
      b.appendChild(d2);
      b.onclick = function () { moThu(t.ma_thu); };
      o.appendChild(b);
    });
  }

  function gioVn(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  }

  $('o-tim').oninput = function () {
    clearTimeout($('o-tim')._ho);
    $('o-tim')._ho = setTimeout(function () { trangThai.tim = $('o-tim').value.trim(); napDs(); }, 350);
  };
  $('nut-lam-moi').onclick = napDs;
  $('nut-ve-ds').onclick = napDs;

  /* ───── một lá thư ───── */
  function moThu(ma) {
    di('man-thu');
    $('chi-tiet').textContent = '';
    $('chi-tiet').appendChild(el('p', 'mo', 'Đang mở thư…'));
    Promise.all([goiTc('doc_thu', { ma_thu: ma }), trangThai.mau.length ? null : goiTc('mau_hoi_am', {})])
      .then(function (kq) {
        var d = kq[0];
        if (khiHetPhien(d)) return;
        if (kq[1] && kq[1].ok) trangThai.mau = kq[1].du_lieu.mau;
        $('chi-tiet').textContent = '';
        if (!d.ok) { $('chi-tiet').appendChild(el('p', 'loi', d.loi)); return; }
        trangThai.thu = d.du_lieu;
        veThu(d.du_lieu);
      });
  }

  function veThu(t) {
    var o = $('chi-tiet');
    var dau = el('div', 'khoi' + (t.muc === MUC_KHAN ? ' khan' : ''));
    var h = el('h1', '', t.ma_thu + ' · ' + t.muc);
    dau.appendChild(h);
    dau.appendChild(el('p', 'mo nho', 'Gửi lúc ' + gioVn(t.luc_gui) + ' · ' + t.trang_thai +
      (t.nguoi_xu_ly ? ' · ' + t.nguoi_xu_ly + ' đang giữ' : '')));
    if (t.xin_xoa) dau.appendChild(el('p', 'loi', 'Em đã xin xoá lá thư này. Máy giữ lại vì nó ở mức Khẩn — hãy đọc đó như dấu hiệu em muốn rút lại.'));
    o.appendChild(dau);

    o.appendChild(el('h3', '', 'Em kể'));
    var hoi = [['thuc_trang', 'Điều gì khiến em áp lực hoặc buồn phiền?'],
               ['hoan_canh', 'Em có đang cố trở thành người khác mong đợi?'],
               ['goc_nhin', 'Điều gì khiến em vui nhất khi đến trường?'],
               ['tu_do', 'Còn điều gì em muốn kể nữa không?']];
    var kThu = el('div', 'khoi');
    hoi.forEach(function (c) {
      var v = (t.tra_loi[c[0]] || '').trim();
      if (!v) return;
      kThu.appendChild(el('p', 'cau-hoi', c[1]));
      kThu.appendChild(el('p', 'tra-loi', v));
    });
    if (!kThu.childNodes.length) kThu.appendChild(el('p', 'mo', 'Em không viết gì trong các ô câu hỏi.'));
    o.appendChild(kThu);

    o.appendChild(el('h3', '', 'Em chọn'));
    var kChon = el('div', 'khoi');
    kChon.appendChild(el('p', '', ['Chủ đề: ' + t.chu_de_nhan, 'Tâm trạng: ' + t.tam_trang_nhan,
      'Mong muốn: ' + t.mong_muon_nhan, 'Thường kể với: ' + t.doi_tuong_nhan].join(' · ')));
    o.appendChild(kChon);

    if (t.lien_he) {
      o.appendChild(el('h3', '', 'Em tự để lại liên hệ'));
      var kLh = el('div', 'khoi');
      kLh.appendChild(el('p', '', [t.lien_he.ten, t.lien_he.lop, t.lien_he.dien_thoai].filter(Boolean).join(' · ')));
      o.appendChild(kLh);
    }

    o.appendChild(el('h3', '', 'Vì sao xếp mức này'));
    var kLy = el('div', 'khoi');
    kLy.appendChild(el('p', 'ly-do', t.ly_do_xep_muc || '(không có)'));
    o.appendChild(kLy);

    veHangNut(o, t);

    if (t.hoi_am.length) {
      o.appendChild(el('h3', '', 'Hồi âm đã gửi'));
      var kHa = el('div', 'khoi');
      t.hoi_am.forEach(function (h) {
        var k = el('div', 'hoi-am-cu');
        k.appendChild(el('p', 'mo nho', h.but_danh + ' · ' + gioVn(h.luc)));
        k.appendChild(el('p', '', h.noi_dung));
        kHa.appendChild(k);
      });
      o.appendChild(kHa);
    }

    veKhungHoiAm(o, t);
  }

  function veHangNut(o, t) {
    var hang = el('div', 'hang-nut');
    var toi = (Phien.doc() || {}).but_danh;
    if (t.nguoi_xu_ly !== toi) {
      var n = el('button', 'nut chinh', t.nguoi_xu_ly ? 'Giành lại từ ' + t.nguoi_xu_ly : 'Tôi nhận lá thư này');
      n.type = 'button';
      n.onclick = function () {
        n.disabled = true;
        goiTc('nhan_thu', { ma_thu: t.ma_thu, phien_thu: t.phien, gianh: t.nguoi_xu_ly ? 'CO' : 'KHONG' })
          .then(function (d) { n.disabled = false; if (khiHetPhien(d)) return; if (!d.ok) return alert(d.loi); moThu(t.ma_thu); });
      };
      hang.appendChild(n);
    } else {
      var tr = el('button', 'nut', 'Trả lại cho mọi người');
      tr.type = 'button';
      tr.onclick = function () {
        goiTc('tra_thu', { ma_thu: t.ma_thu, phien_thu: t.phien })
          .then(function (d) { if (khiHetPhien(d)) return; if (!d.ok) return alert(d.loi); moThu(t.ma_thu); });
      };
      hang.appendChild(tr);
    }
    var doi = el('button', 'nut', 'Đổi mức');
    doi.type = 'button';
    doi.onclick = function () {
      var m = prompt('Mức mới (Khẩn / Ưu tiên / Thường / Tích cực):', t.muc);
      if (!m) return;
      var ly = prompt('Vì sao đổi? Người đọc sau cần biết.');
      if (!ly) return;
      goiTc('doi_muc', { ma_thu: t.ma_thu, muc: m.trim(), ly_do: ly.trim(), phien_thu: t.phien })
        .then(function (d) { if (khiHetPhien(d)) return; if (!d.ok) return alert(d.loi); moThu(t.ma_thu); });
    };
    hang.appendChild(doi);
    o.appendChild(hang);
  }

  function veKhungHoiAm(o, t) {
    o.appendChild(el('h3', '', 'Viết hồi âm'));
    var k = el('div', 'khoi');

    if (trangThai.mau.length) {
      var lb = el('label', '', 'Mẫu để bắt đầu');
      lb.setAttribute('for', 'o-mau');
      k.appendChild(lb);
      var sel = el('select');
      sel.id = 'o-mau';
      sel.appendChild(new Option('— không dùng mẫu —', ''));
      // MỌI mẫu đều hiện: thầy cô biết lá thư này cần gì rõ hơn phép đoán của máy,
      // và một danh sách tự rút gọn sẽ giấu đúng cái mẫu người ta đang tìm.
      trangThai.mau.forEach(function (m) {
        sel.appendChild(new Option(m.nhan + (m.dung_khi ? ' — ' + m.dung_khi : ''), m.ma));
      });
      k.appendChild(sel);
    }

    var lb2 = el('label', '', 'Hồi âm gửi cho em');
    lb2.setAttribute('for', 'o-hoi-am');
    k.appendChild(lb2);
    var ta = el('textarea');
    ta.id = 'o-hoi-am';
    k.appendChild(ta);
    var dem = el('p', 'dem-ky-tu');
    k.appendChild(dem);
    var nut = el('button', 'nut chinh', 'Gửi hồi âm');
    nut.type = 'button';
    k.appendChild(nut);
    o.appendChild(k);

    if (trangThai.mau.length) {
      $('o-mau').onchange = function () {
        var m = trangThai.mau.filter(function (x) { return x.ma === this.value; }.bind(this))[0];
        if (!m) return;
        if (ta.value.trim() && !confirm('Thay chữ đang viết bằng mẫu này?')) return;
        ta.value = m.noi_dung;
        xetNut();
        ta.focus();
      };
    }

    /**
     * Khoá nút cho tới khi không còn chỗ [ ] nào và đủ dài. Máy chủ canh lại
     * đúng hai luật này — ở đây chỉ để thầy cô thấy ngay, không phải chờ.
     */
    function xetNut() {
      var v = ta.value.trim();
      var conO = /\[\s*\]/.test(v);
      var ngan = v.length < 40;
      nut.disabled = conO || ngan;
      dem.textContent = conO ? 'Còn chỗ [ ] chưa điền.'
        : ngan ? 'Còn thiếu ' + (40 - v.length) + ' ký tự.'
        : v.length + ' ký tự.';
    }
    ta.oninput = xetNut;
    xetNut();

    nut.onclick = function () {
      nut.disabled = true; nut.textContent = 'Đang gửi…';
      goiTc('hoi_am', { ma_thu: t.ma_thu, noi_dung: ta.value.trim() }).then(function (d) {
        nut.textContent = 'Gửi hồi âm';
        if (khiHetPhien(d)) return;
        if (!d.ok) { nut.disabled = false; alert(d.loi); return; }
        moThu(t.ma_thu);
      });
    };
  }

  /* ───── mở trang ───── */
  goiTc('ping', {}).then(function (d) {
    if (d.ok && d.du_lieu.moi_truong) {
      $('nhan-moi-truong').textContent = d.du_lieu.moi_truong === 'THU' ? 'BẢN THỬ' : '';
      $('nhan-moi-truong').hidden = d.du_lieu.moi_truong !== 'THU';
    }
  });

  if (Phien.doc()) {
    goiTc('toi_la_ai', {}).then(function (d) {
      if (!d.ok) { Phien.xoa(); return veDangNhap(''); }
      $('thanh').hidden = false;
      $('toi-la').textContent = d.du_lieu.but_danh + ' · ' + d.du_lieu.vai;
      napDs();
    });
  } else {
    di('man-dang-nhap');
  }
})();
