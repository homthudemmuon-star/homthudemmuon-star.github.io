/* Bàn tư vấn. Mọi luật thật nằm ở máy chủ — ở đây chỉ là cái khoá thứ nhất,
   để thầy cô biết ngay chứ không phải chờ một vòng gọi. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var CAC_MAN = ['man-dang-nhap', 'man-otp', 'man-doi-mk', 'man-ban'];
  var MUC_KHAN = 'Khẩn', MUC_UU_TIEN = 'Ưu tiên';
  var TOI_THIEU_KY_TU = 40;
  var NHOM_LOC = [
    ['tat_ca', 'Tất cả'], ['khan_chua_xu_ly', 'Khẩn chưa xử lý'], ['chua_ai_nhan', 'Chưa ai nhận'],
    ['dang_viet', 'Đang viết'], ['da_hoi_am', 'Đã hồi âm'], ['cho_duyet', 'Chờ duyệt'], ['xin_xoa', 'Em xin xoá']
  ];

  var S = { loc: 'tat_ca', tim: '', veTam: '', thu: null, mau: [], dangMo: '' };

  /* ───── nền sáng/tối ───── */
  var nen = localStorage.getItem('tdm_tc_nen') ||
    (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'toi' : 'sang');
  document.documentElement.setAttribute('data-nen', nen);
  $('nut-nen').onclick = function () {
    nen = nen === 'sang' ? 'toi' : 'sang';
    document.documentElement.setAttribute('data-nen', nen);
    localStorage.setItem('tdm_tc_nen', nen);
  };

  /* ───── tiện ích ───── */
  function el(the, lop, chu) {
    var e = document.createElement(the);
    if (lop) e.className = lop;
    if (chu !== undefined) e.textContent = chu;
    return e;
  }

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

  /** Thông báo thoáng qua. Thay cho alert(): alert chặn cả trang và trông như lỗi hệ thống. */
  function loa(chu, hong) {
    var d = el('div', hong ? 'hong' : '', chu);
    $('loa').appendChild(d);
    setTimeout(function () { d.remove(); }, hong ? 6000 : 3200);
  }

  function gioVn(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('vi-VN',
      { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  /** "3 giờ trước" dễ thấy lá nào đang trễ hơn là một mốc giờ tuyệt đối. */
  function tuongDoi(iso) {
    if (!iso) return '';
    var phut = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (phut < 1) return 'vừa xong';
    if (phut < 60) return phut + ' phút trước';
    var gio = Math.floor(phut / 60);
    if (gio < 24) return gio + ' giờ trước';
    var ngay = Math.floor(gio / 24);
    return ngay + ' ngày trước';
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
        if (d.du_lieu.can_otp) {
          S.veTam = d.du_lieu.ve_tam;
          $('o-otp').value = '';
          di('man-otp');
          $('o-otp').focus();
          return;
        }
        vaoLam(d.du_lieu);
      });
  };

  $('nut-huy-otp').onclick = function () { veDangNhap(''); };

  $('form-otp').onsubmit = function (e) {
    e.preventDefault();
    var nut = $('nut-otp');
    nut.disabled = true; nut.textContent = 'Đang kiểm…';
    baoLoi('loi-otp', '');
    goiTc('xac_thuc_otp', {
      ve_tam: S.veTam,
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
    datThanh(du.but_danh, du.vai);
    if (du.doi_mat_khau) { di('man-doi-mk'); $('o-mk-cu').focus(); return; }
    moBan();
  }

  function datThanh(butDanh, vai) {
    $('thanh').hidden = false;
    $('toi-la').textContent = butDanh + ' · ' + ({ tu_van: 'tư vấn', bao_ve: 'bảo vệ', quan_tri: 'quản trị' }[vai] || vai);
  }

  $('form-doi-mk').onsubmit = function (e) {
    e.preventDefault();
    baoLoi('loi-doi-mk', '');
    goiTc('doi_mat_khau', { mat_khau_cu: $('o-mk-cu').value, mat_khau_moi: $('o-mk-moi').value })
      .then(function (d) {
        if (khiHetPhien(d)) return;
        if (!d.ok) return baoLoi('loi-doi-mk', d.loi);
        $('o-mk-cu').value = $('o-mk-moi').value = '';
        loa('Đã đổi mật khẩu.');
        moBan();
      });
  };

  $('nut-thoat').onclick = function () {
    goiTc('thoat', {}).then(function () { Phien.xoa(); veDangNhap(''); });
  };

  /* ───── bàn làm việc ───── */
  function moBan() {
    di('man-ban');
    napDs();
  }

  function dangTai() {
    var o = $('bang-thu');
    o.textContent = '';
    for (var i = 0; i < 5; i++) o.appendChild(el('div', 'xuong'));
  }

  function napDs(giuDangMo) {
    $('ds-trong').hidden = true;
    dangTai();
    goiTc('ds_thu', { loc: S.loc, tim: S.tim }).then(function (d) {
      if (khiHetPhien(d)) return;
      $('bang-thu').textContent = '';
      if (!d.ok) { $('bang-thu').appendChild(el('p', 'loi', d.loi)); return; }
      veLoc(d.du_lieu.dem);
      veBang(d.du_lieu.thu);
      if (giuDangMo && S.dangMo) danhDauDangMo();
    });
  }

  function veLoc(dem) {
    var o = $('loc');
    o.textContent = '';
    NHOM_LOC.forEach(function (n) {
      var so = dem[n[0]] === undefined ? 0 : dem[n[0]];
      var b = el('button', 'chip' + (n[0] === 'khan_chua_xu_ly' && so > 0 ? ' co-khan' : ''));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(S.loc === n[0]));
      b.appendChild(document.createTextNode(n[1]));
      b.appendChild(el('span', 'dem', String(so)));
      b.onclick = function () { S.loc = n[0]; napDs(true); };
      o.appendChild(b);
    });
  }

  function lopMuc(muc) {
    return muc === MUC_KHAN ? ' khan' : muc === MUC_UU_TIEN ? ' uu-tien' : '';
  }

  function veBang(ds) {
    var o = $('bang-thu');
    o.textContent = '';
    $('ds-trong').hidden = ds.length > 0;
    ds.forEach(function (t) {
      var xong = t.trang_thai === 'Đã hồi âm';
      var b = el('button', 'the-thu' + (t.muc === MUC_KHAN && !xong ? ' khan' : '') + (xong ? ' da-xong' : ''));
      b.type = 'button';
      b.setAttribute('role', 'listitem');
      b.dataset.ma = t.ma_thu;

      var d1 = el('div', 'dong1');
      d1.appendChild(el('span', 'cham' + lopMuc(t.muc)));
      d1.appendChild(el('span', 'ma', t.ma_thu));
      var luc = el('span', 'luc', tuongDoi(t.luc_gui));
      luc.title = gioVn(t.luc_gui);
      d1.appendChild(luc);
      b.appendChild(d1);

      var d2 = el('div', 'dong2');
      [t.trang_thai, t.chu_de_nhan, t.tam_trang_nhan].filter(Boolean).forEach(function (c, i) {
        if (i) d2.appendChild(el('span', '', '·'));
        d2.appendChild(el('span', '', c));
      });
      if (t.nguoi_xu_ly) { d2.appendChild(el('span', '', '·')); d2.appendChild(el('span', '', t.nguoi_xu_ly)); }
      if (t.so_hoi_am) d2.appendChild(el('span', 'co', t.so_hoi_am + ' hồi âm'));
      if (t.nguon_la) d2.appendChild(el('span', 'co', 'chờ duyệt'));
      if (t.xin_xoa) d2.appendChild(el('span', 'co khan', 'em xin xoá'));
      if (t.luong_bao_ve) d2.appendChild(el('span', 'co khan', 'luồng bảo vệ'));
      if (t.thu_gia) d2.appendChild(el('span', 'co', 'thư thử'));
      b.appendChild(d2);

      b.onclick = function () { moThu(t.ma_thu); };
      o.appendChild(b);
    });
    danhDauDangMo();
  }

  function danhDauDangMo() {
    [].slice.call(document.querySelectorAll('.the-thu')).forEach(function (b) {
      b.setAttribute('aria-current', String(b.dataset.ma === S.dangMo));
    });
  }

  $('o-tim').oninput = function () {
    clearTimeout($('o-tim')._ho);
    $('o-tim')._ho = setTimeout(function () { S.tim = $('o-tim').value.trim(); napDs(true); }, 350);
  };
  $('nut-lam-moi').onclick = function () { napDs(true); };
  $('nut-ve-ds').onclick = function () { $('man-ban').classList.remove('dang-doc'); };

  /* ───── một lá thư ───── */
  function moThu(ma) {
    S.dangMo = ma;
    danhDauDangMo();
    $('man-ban').classList.add('dang-doc');
    $('chua-chon').hidden = true;
    $('chi-tiet').textContent = '';
    $('chi-tiet').appendChild(el('p', 'mo', 'Đang mở thư…'));
    Promise.all([goiTc('doc_thu', { ma_thu: ma }), S.mau.length ? null : goiTc('mau_hoi_am', {})])
      .then(function (kq) {
        var d = kq[0];
        if (khiHetPhien(d)) return;
        if (kq[1] && kq[1].ok) S.mau = kq[1].du_lieu.mau;
        $('chi-tiet').textContent = '';
        if (!d.ok) { $('chi-tiet').appendChild(el('p', 'loi', d.loi)); return; }
        S.thu = d.du_lieu;
        veThu(d.du_lieu);
        $('cot-phai').scrollTop = 0;
      });
  }

  function veThu(t) {
    var o = $('chi-tiet');

    var dau = el('div', 'dau-thu');
    dau.appendChild(el('h2', 'ma-lon', t.ma_thu));
    dau.appendChild(el('span', 'muc' + lopMuc(t.muc), t.muc));
    var phu = el('div', 'mo nho');
    phu.style.flexBasis = '100%';
    phu.textContent = [gioVn(t.luc_gui) + ' (' + tuongDoi(t.luc_gui) + ')', t.trang_thai,
      t.nguoi_xu_ly ? t.nguoi_xu_ly + ' đang giữ' : ''].filter(Boolean).join(' · ');
    dau.appendChild(phu);
    o.appendChild(dau);

    if (t.xin_xoa) {
      var canh = el('div', 'khoi khan');
      canh.appendChild(el('p', '', 'Em đã xin xoá lá thư này. Máy giữ lại vì nó ở mức Khẩn — hãy đọc đó như dấu hiệu em muốn rút lại.'));
      o.appendChild(canh);
    }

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
    var the = el('div', 'the-nho');
    [['Chủ đề', t.chu_de_nhan], ['Tâm trạng', t.tam_trang_nhan],
     ['Mong muốn', t.mong_muon_nhan], ['Thường kể với', t.doi_tuong_nhan]]
      .forEach(function (c) { if (c[1]) the.appendChild(el('span', '', c[0] + ': ' + c[1])); });
    kChon.appendChild(the);
    /* Câu "em có muốn thầy cô tìm gặp em không" đứng riêng, không lẫn vào
       dãy chip: nó là thứ quyết định thầy cô làm gì tiếp theo. */
    if (t.mong_gap_mat_nhan) {
      kChon.appendChild(el('p', 'mo nho',
        'Em có muốn thầy cô tìm gặp: ' + t.mong_gap_mat_nhan
        + (t.lien_he ? '' : ' — nhưng em không để lại liên hệ nào.')));
    }
    o.appendChild(kChon);

    if (t.lien_he) {
      o.appendChild(el('h3', '', 'Em tự để lại liên hệ'));
      var kLh = el('div', 'khoi');
      kLh.appendChild(el('p', '', [t.lien_he.ten, t.lien_he.lop, t.lien_he.dien_thoai].filter(Boolean).join(' · ')));
      kLh.appendChild(el('p', 'mo nho', 'Em tự điền ô này. Ngoài đây ra, hệ thống không biết em là ai.'));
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
    hang.style.marginTop = '14px';
    var toi = (Phien.doc() || {}).but_danh;

    if (t.nguoi_xu_ly !== toi) {
      var n = el('button', 'nut chinh', t.nguoi_xu_ly ? 'Giành lại từ ' + t.nguoi_xu_ly : 'Tôi nhận lá thư này');
      n.type = 'button';
      n.onclick = function () {
        n.disabled = true;
        goiTc('nhan_thu', { ma_thu: t.ma_thu, phien_thu: t.phien, gianh: t.nguoi_xu_ly ? 'CO' : 'KHONG' })
          .then(function (d) {
            n.disabled = false;
            if (khiHetPhien(d)) return;
            if (!d.ok) return loa(d.loi, true);
            loa('Lá thư này giờ là của thầy/cô.');
            lamMoiCa(t.ma_thu);
          });
      };
      hang.appendChild(n);
    } else {
      var tr = el('button', 'nut', 'Trả lại cho mọi người');
      tr.type = 'button';
      tr.onclick = function () {
        goiTc('tra_thu', { ma_thu: t.ma_thu, phien_thu: t.phien }).then(function (d) {
          if (khiHetPhien(d)) return;
          if (!d.ok) return loa(d.loi, true);
          loa('Đã trả lá thư về danh sách chung.');
          lamMoiCa(t.ma_thu);
        });
      };
      hang.appendChild(tr);
    }

    var doi = el('button', 'nut', 'Đổi mức');
    doi.type = 'button';
    doi.onclick = function () { moHopDoiMuc(t); };
    hang.appendChild(doi);
    o.appendChild(hang);
  }

  function lamMoiCa(ma) { moThu(ma); napDs(true); }

  /* ───── hộp thoại đổi mức ───── */
  function moHopDoiMuc(t) {
    var hop = $('hop-doi-muc');
    $('o-muc-moi').value = t.muc;
    $('o-ly-do').value = '';
    baoLoi('loi-doi-muc', '');
    hop.showModal();
    $('o-ly-do').focus();

    $('nut-huy-muc').onclick = function () { hop.close(); };
    $('nut-luu-muc').onclick = function () {
      var ly = $('o-ly-do').value.trim();
      if (!ly) return baoLoi('loi-doi-muc', 'Đổi mức thì phải ghi vì sao — người đọc sau cần biết.');
      goiTc('doi_muc', { ma_thu: t.ma_thu, muc: $('o-muc-moi').value, ly_do: ly, phien_thu: t.phien })
        .then(function (d) {
          if (khiHetPhien(d)) return;
          if (!d.ok) return baoLoi('loi-doi-muc', d.loi);
          hop.close();
          loa('Đã đổi mức thành ' + d.du_lieu.muc + '.');
          lamMoiCa(t.ma_thu);
        });
    };
  }

  /* ───── khung viết hồi âm ───── */
  function veKhungHoiAm(o, t) {
    o.appendChild(el('h3', '', 'Viết hồi âm'));
    var k = el('div', 'khoi');

    if (S.mau.length) {
      var lb = el('label', '', 'Mẫu để bắt đầu');
      lb.setAttribute('for', 'o-mau');
      k.appendChild(lb);
      var sel = el('select');
      sel.id = 'o-mau';
      sel.appendChild(new Option('— không dùng mẫu —', ''));
      // MỌI mẫu đều hiện: thầy cô biết lá thư này cần gì rõ hơn phép đoán của máy,
      // và một danh sách tự rút gọn sẽ giấu đúng cái mẫu người ta đang tìm.
      S.mau.forEach(function (m) {
        sel.appendChild(new Option(m.nhan + (m.dung_khi ? ' — ' + m.dung_khi : ''), m.ma));
      });
      k.appendChild(sel);
    }

    var lb2 = el('label', '', 'Hồi âm gửi cho em');
    lb2.setAttribute('for', 'o-hoi-am');
    k.appendChild(lb2);
    var ta = el('textarea');
    ta.id = 'o-hoi-am';
    ta.placeholder = 'Em sẽ đọc đúng những chữ này bằng mã của em.';
    k.appendChild(ta);

    var hang = el('div', 'hang-viet');
    var nut = el('button', 'nut chinh', 'Gửi hồi âm');
    nut.type = 'button';
    hang.appendChild(nut);
    var dem = el('p', 'dem-ky-tu');
    hang.appendChild(dem);
    k.appendChild(hang);
    o.appendChild(k);

    if (S.mau.length) {
      $('o-mau').onchange = function () {
        var ma = this.value, m = null;
        S.mau.forEach(function (x) { if (x.ma === ma) m = x; });
        if (!m) return;
        if (ta.value.trim() && !confirm('Thay chữ đang viết bằng mẫu này?')) { this.value = ''; return; }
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
      var ngan = v.length < TOI_THIEU_KY_TU;
      nut.disabled = conO || ngan;
      dem.className = 'dem-ky-tu' + (nut.disabled ? ' chua-duoc' : '');
      dem.textContent = conO ? 'Còn chỗ [ ] chưa điền.'
        : ngan ? 'Còn thiếu ' + (TOI_THIEU_KY_TU - v.length) + ' ký tự.'
        : v.length + ' ký tự.';
    }
    ta.oninput = xetNut;
    xetNut();

    nut.onclick = function () {
      nut.disabled = true; nut.textContent = 'Đang gửi…';
      goiTc('hoi_am', { ma_thu: t.ma_thu, noi_dung: ta.value.trim() }).then(function (d) {
        nut.textContent = 'Gửi hồi âm';
        if (khiHetPhien(d)) return;
        if (!d.ok) { nut.disabled = false; return loa(d.loi, true); }
        loa('Đã gửi hồi âm. Em đọc được bằng mã của em.');
        lamMoiCa(t.ma_thu);
      });
    };
  }

  /* ───── mở trang ───── */
  goiTc('ping', {}).then(function (d) {
    if (d.ok && d.du_lieu.moi_truong === 'THU') $('nhan-moi-truong').hidden = false;
  });

  if (Phien.doc()) {
    goiTc('toi_la_ai', {}).then(function (d) {
      if (!d.ok) { Phien.xoa(); return veDangNhap(''); }
      datThanh(d.du_lieu.but_danh, d.du_lieu.vai);
      moBan();
    });
  } else {
    di('man-dang-nhap');
  }
})();
