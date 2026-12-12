/* Thư đêm muộn — màn hình của em. Xưng hô: màn hình gọi học sinh là "em". */
(function () {
  'use strict';

  var CHU_NHAP = {};          // câu trả lời đang gõ
  var DU_LIEU = null;         // tab NoiDung
  var BUOC = 0;
  var MO_LUC = Date.now();
  var MA_YEU_CAU = null;
  var KHOA_NHAP = 'tdm_nhap_v1';

  /* Từ khoá bật khung cứu trợ. Để NGAY TRONG TRANG, không gọi máy chủ: khung
     phải hiện lúc em đang gõ, và một ô Sheet gõ sai là một em gọi nhầm số
     giữa đêm. Chữ em gõ không rời khỏi máy trong lúc quét. */
  var TU_CUU_TRO = ['tu tu', 'tu sat', 'muon chet', 'khong muon song', 'ket thuc cuoc doi',
    'bien mat', 'tu hai', 'rach tay', 'cat tay', 'uong thuoc', 'nhay lau', 'treo co',
    'khong chiu noi', 'bo cuoc', 'buong bo', 'khong con thiet'];

  var $ = function (id) { return document.getElementById(id); };
  var el = function (the, lop, chu) {
    var e = document.createElement(the);
    if (lop) e.className = lop;
    if (chu !== undefined) e.textContent = chu;
    return e;
  };

  /* ───────── chuyển màn ───────── */
  var CAC_MAN = ['man-chao', 'man-cong', 'man-viet', 'man-xem-lai', 'man-da-gui', 'man-tra-cuu'];
  /* Hai lớp nền theo việc em đang làm: nền đêm cho lúc em bước vào và lúc
     thư bay đi, nền kem cho lúc em phải đọc và phải viết. Chữ dài trên nền
     tối đọc mỏi hơn, nên bốn bước viết thư luôn ở nền sáng. */
  var NEN = {
    'man-chao': 'dem', 'man-cong': 'dem', 'man-da-gui': 'dem',
    'man-viet': 'sang', 'man-xem-lai': 'sang', 'man-tra-cuu': 'sang'
  };
  function di(ten) {
    CAC_MAN.forEach(function (m) { $(m).hidden = (m !== ten); });
    document.body.className = NEN[ten] || 'sang';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var h1 = $(ten).querySelector('h1, h2');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (ev) {
    var n = ev.target.closest('[data-di]');
    if (!n) return;
    if (n.dataset.di === 'man-cong') return moViet();
    di(n.dataset.di);
  });

  /* ───────── cổng vào ───────── */
  function veDaNho() {
    try {
      var v = JSON.parse(localStorage.getItem('tdm_ve') || 'null');
      if (v && v.den > Date.now()) return v.ma;
    } catch (e) { /* bỏ qua */ }
    return null;
  }
  function nhoVe(ma, soNgay) {
    localStorage.setItem('tdm_ve', JSON.stringify({ ma: ma, den: Date.now() + soNgay * 864e5 }));
  }

  function moViet() {
    if (!DU_LIEU) { napNoiDung(); }
    var v = veDaNho();
    if (v !== null) { batDauViet(); return; }
    goi('ping', {}, 12000).then(function (d) {
      if (d.che_do_cong_vao === 'mo') { nhoVe('', 1); batDauViet(); return; }
      $('nut-khong-ma').hidden = !d.cho_cua_thoat;
      di('man-cong');
    }).catch(function () { di('man-cong'); });
  }

  $('nut-cong').addEventListener('click', function () {
    var ma = $('o-cong').value.trim();
    vaoBangMa(ma);
  });
  $('o-cong').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('nut-cong').click(); });
  $('nut-khong-ma').addEventListener('click', function () { vaoBangMa(''); });

  function vaoBangMa(ma) {
    var nut = $('nut-cong');
    nut.disabled = true; nut.textContent = 'Đang kiểm…';
    $('cong-loi').hidden = true;
    goi('kiem_cong_vao', { ve_vao: ma }).then(function (d) {
      nhoVe(ma, d.nho_may_ngay || 90);
      batDauViet();
    }).catch(function (e) {
      $('cong-loi').textContent = e.message;
      $('cong-loi').hidden = false;
    }).then(function () {
      nut.disabled = false; nut.textContent = 'Vào viết thư';
    });
  }

  /* ───────── dữ liệu câu hỏi ───────── */
  function napNoiDung() {
    var cu = sessionStorage.getItem('tdm_noi_dung');
    if (cu) { try { DU_LIEU = JSON.parse(cu); veBuoc(); } catch (e) { /* nạp lại */ } }
    return goi('noi_dung', {}, 20000).then(function (d) {
      DU_LIEU = d.nhom;
      sessionStorage.setItem('tdm_noi_dung', JSON.stringify(DU_LIEU));
      veBuoc();
    }).catch(function () {
      if (!DU_LIEU) {
        $('noi-buoc').innerHTML = '';
        var l = el('div', 'loi', 'Chưa nối được với máy chủ. Em kiểm tra mạng rồi tải lại trang nhé.');
        $('noi-buoc').appendChild(l);
      }
    });
  }

  function batDauViet() {
    BUOC = 0; MO_LUC = Date.now();
    MA_YEU_CAU = chuoiNgauNhien(20);
    docNhap();
    di('man-viet');
    if (DU_LIEU) veBuoc(); else napNoiDung();
  }

  /* ───────── vẽ từng bước ───────── */
  function veBuoc() {
    if (!DU_LIEU) return;
    var n = $('noi-buoc');
    n.innerHTML = '';
    ['0', '1', '2', '3'].forEach(function (i, k) {
      var v = $('thanh-buoc').children[k];
      v.className = k < BUOC ? 'xong' : (k === BUOC ? 'nay' : '');
    });

    if (BUOC === 0) {
      n.appendChild(tieuDe('Trời trong lòng em hôm nay thế nào?', 'Không có câu trả lời nào sai cả.'));
      n.appendChild(nhomChon('tam_trang', 'tam_trang', false, 'doi'));
      n.appendChild(tieuDe('Em thường chia sẻ chuyện của mình với ai?', ''));
      n.appendChild(nhomChon('doi_tuong', 'doi_tuong', false, 'doi'));
    } else if (BUOC === 1) {
      n.appendChild(tieuDe('Chuyện của em thuộc về điều gì?', 'Em chọn bao nhiêu cũng được.'));
      n.appendChild(nhomChon('chu_de', 'chu_de', true, ''));
    } else if (BUOC === 2) {
      n.appendChild(tieuDe('Em kể cho thầy cô nghe nhé', 'Câu nào em không muốn trả lời thì để trống.'));
      (DU_LIEU.cau_hoi || []).forEach(function (c) { n.appendChild(oViet(c)); });
    } else {
      n.appendChild(tieuDe('Em mong điều gì ở lá thư này?', ''));
      n.appendChild(nhomChon('mong_muon', 'mong_muon', false, ''));
      /* Hỏi thẳng chuyện gặp mặt, vì ô liên hệ tự điền ở màn cuối thì mười
         lá trống cả mười. Em chọn "Có" cũng vẫn ẩn danh — thầy cô chỉ biết
         là có người muốn gặp, không biết là ai, trừ khi em tự để lại tên. */
      /* Chỉ vẽ khi tab NoiDung đã có nhóm này. Máy chủ chưa chạy cài đặt
         thì em thấy một câu hỏi không có lựa chọn nào — thà không hỏi. */
      if ((DU_LIEU.mong_gap || []).length) {
        n.appendChild(tieuDe('Em có muốn thầy cô tìm gặp em không?',
          'Chọn gì cũng được, và chọn rồi vẫn đổi ý được. Em không để lại tên thì thầy cô vẫn không biết em là ai.'));
        n.appendChild(nhomChon('mong_gap', 'mong_gap_mat', false, ''));
      }
    }
    $('nut-lui').textContent = BUOC === 0 ? 'Quay lại' : 'Bước trước';
    $('nut-tien').textContent = BUOC === 3 ? 'Đọc lại thư' : 'Tiếp tục';
    quetCuuTro();
  }

  // Tiêu đề của một bước là CHỮ, không phải một cái thẻ: một khung viền rỗng
  // chỉ chứa dòng tiêu đề trông như một ô người ta quên điền.
  function tieuDe(chinh, phu) {
    var b = el('div', 'de-buoc');
    b.appendChild(el('h2', '', chinh));
    if (phu) b.appendChild(el('p', 'de', phu));
    return b;
  }

  function nhomChon(nhom, khoa, nhieu, lop) {
    var boc = el('div', 'chon ' + (lop || ''));
    (DU_LIEU[nhom] || []).forEach(function (c) {
      var b = el('button', 'o');
      b.type = 'button';
      if (c.icon) b.appendChild(el('span', 'bieu', c.icon));
      b.appendChild(el('span', '', c.nhan));
      var dangChon = nhieu
        ? (CHU_NHAP[khoa] || []).indexOf(c.ma) !== -1
        : CHU_NHAP[khoa] === c.ma;
      b.setAttribute('aria-pressed', dangChon ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (nhieu) {
          var ds = CHU_NHAP[khoa] || [];
          var v = ds.indexOf(c.ma);
          if (v === -1) ds.push(c.ma); else ds.splice(v, 1);
          CHU_NHAP[khoa] = ds;
        } else {
          CHU_NHAP[khoa] = (CHU_NHAP[khoa] === c.ma) ? '' : c.ma;
        }
        luuNhap(); veBuoc();
      });
      boc.appendChild(b);
    });
    return boc;
  }

  function oViet(c) {
    var b = el('div', 'the');
    var id = 'o_' + c.ma;
    var nhan = el('label', 'hoi', c.nhan);
    nhan.setAttribute('for', id);
    b.appendChild(nhan);
    var t = el('textarea', c.tham_so === 'lon' ? 'lon' : '');
    t.id = id;
    t.value = CHU_NHAP[c.ma] || '';
    t.maxLength = 5000;
    var dem = el('div', 'dem-chu', '');
    var capNhatDem = function () { dem.textContent = t.value.length + ' / 5000'; };
    t.addEventListener('input', function () {
      CHU_NHAP[c.ma] = t.value;
      capNhatDem(); luuNhap(); quetCuuTro();
    });
    capNhatDem();
    b.appendChild(t);
    b.appendChild(dem);
    return b;
  }

  /* ───────── khung cứu trợ ───────── */
  function boDau(s) {
    return String(s || '').toLowerCase()
      .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a').replace(/[èéẹẻẽêềếệểễ]/g, 'e')
      .replace(/[ìíịỉĩ]/g, 'i').replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
      .replace(/[ùúụủũưừứựửữ]/g, 'u').replace(/[ỳýỵỷỹ]/g, 'y').replace(/đ/g, 'd');
  }
  function quetCuuTro() {
    var chu = boDau(['thuc_trang', 'hoan_canh', 'goc_nhin', 'tu_do']
      .map(function (k) { return CHU_NHAP[k] || ''; }).join(' '));
    var trung = TU_CUU_TRO.some(function (t) { return chu.indexOf(t) !== -1; });
    var nang = CHU_NHAP.tam_trang === 'bao';
    $('cuu-tro').hidden = !(trung || nang);
  }

  /* ───────── giữ nháp ───────── */
  function luuNhap() { try { localStorage.setItem(KHOA_NHAP, JSON.stringify(CHU_NHAP)); } catch (e) {} }
  function docNhap() {
    try { CHU_NHAP = JSON.parse(localStorage.getItem(KHOA_NHAP) || '{}'); } catch (e) { CHU_NHAP = {}; }
  }
  function xoaNhap() { CHU_NHAP = {}; localStorage.removeItem(KHOA_NHAP); }

  /* ───────── đi tới / lui ───────── */
  $('nut-tien').addEventListener('click', function () {
    if (BUOC === 3) return veXemLai();
    BUOC++; veBuoc();
  });
  $('nut-lui').addEventListener('click', function () {
    if (BUOC === 0) return di('man-chao');
    BUOC--; veBuoc();
  });
  $('nut-sua').addEventListener('click', function () { BUOC = 2; di('man-viet'); veBuoc(); });

  /* ───────── xem lại ─────────
     Mỗi câu trả lời đi kèm CÂU HỎI của nó: đây là màn hình cuối trước khi thư
     rời tay em, bốn đoạn chữ rời nhau thì chính em không biết đoạn nào trả lời
     điều gì. */
  function veXemLai() {
    var d = $('noi-xem-lai');
    d.innerHTML = '';
    var nhan = function (nhom, ma) {
      var c = (DU_LIEU[nhom] || []).filter(function (x) { return x.ma === ma; })[0];
      return c ? c.nhan : '';
    };
    them(d, 'Trời trong lòng em', nhan('tam_trang', CHU_NHAP.tam_trang));
    them(d, 'Em thường chia sẻ với', nhan('doi_tuong', CHU_NHAP.doi_tuong));
    them(d, 'Chuyện của em thuộc về', (CHU_NHAP.chu_de || []).map(function (m) { return nhan('chu_de', m); }).join(' · '));
    (DU_LIEU.cau_hoi || []).forEach(function (c) { them(d, c.nhan, CHU_NHAP[c.ma]); });
    them(d, 'Em mong điều gì', nhan('mong_muon', CHU_NHAP.mong_muon));
    if ((DU_LIEU.mong_gap || []).length) them(d, 'Em có muốn thầy cô tìm gặp', nhan('mong_gap', CHU_NHAP.mong_gap_mat));
    $('gui-loi').hidden = true;
    di('man-xem-lai');
  }
  function them(d, hoi, traLoi) {
    d.appendChild(el('dt', '', hoi));
    var dd = traLoi && String(traLoi).trim()
      ? el('dd', '', traLoi)
      : el('dd', 'trong', 'Em để trống câu này.');
    d.appendChild(dd);
  }

  /* ───────── gửi ───────── */
  $('nut-gui').addEventListener('click', function () {
    var nut = $('nut-gui');
    nut.disabled = true; nut.textContent = 'Đang gửi…';
    $('gui-loi').hidden = true;
    goi('gui_thu', {
      ve_vao: veDaNho() || '',
      ma_yeu_cau: MA_YEU_CAU,
      mo_luc: MO_LUC,
      o_bay: $('o-bay').value,
      doi_tuong: CHU_NHAP.doi_tuong || '',
      chu_de: CHU_NHAP.chu_de || [],
      mong_muon: CHU_NHAP.mong_muon || '',
      mong_gap_mat: CHU_NHAP.mong_gap_mat || '',
      tam_trang: CHU_NHAP.tam_trang || '',
      thuc_trang: CHU_NHAP.thuc_trang || '',
      hoan_canh: CHU_NHAP.hoan_canh || '',
      goc_nhin: CHU_NHAP.goc_nhin || '',
      tu_do: CHU_NHAP.tu_do || '',
      lien_he_ten: $('o-ten').value,
      lien_he_lop: $('o-lop').value,
      lien_he_dienthoai: $('o-dt').value
    }, 30000).then(function (d) {
      $('ma-thu').textContent = d.ma_thu;
      xoaNhap();
      di('man-da-gui');
    }).catch(function (e) {
      // Nháp vẫn còn: em bấm Gửi lại là đi tiếp, không phải viết lại từ đầu.
      $('gui-loi').textContent = e.message + ' Thư của em vẫn còn ở đây — em bấm Gửi lại nhé.';
      $('gui-loi').hidden = false;
    }).then(function () {
      nut.disabled = false; nut.textContent = 'Gửi thư của em';
    });
  });

  $('nut-chep').addEventListener('click', function () {
    var ma = $('ma-thu').textContent;
    var xong = function () {
      $('nut-chep').textContent = 'Đã sao chép ✓';
      setTimeout(function () { $('nut-chep').textContent = 'Sao chép mã'; }, 2500);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(ma).then(xong, xong);
    else xong();
  });

  /* ───────── tra cứu ───────── */
  $('nut-tra').addEventListener('click', traCuu);
  $('o-ma').addEventListener('keydown', function (e) { if (e.key === 'Enter') traCuu(); });

  function traCuu() {
    var nut = $('nut-tra');
    nut.disabled = true; nut.textContent = 'Đang xem…';
    $('tra-loi-loi').hidden = true;
    $('tra-ket-qua').hidden = true;
    goi('tra_cuu', { ma_thu: $('o-ma').value }).then(function (d) {
      veTienTrinh(d);
      $('tra-ket-qua').hidden = false;
    }).catch(function (e) {
      $('tra-loi-loi').textContent = e.message;
      $('tra-loi-loi').hidden = false;
    }).then(function () {
      nut.disabled = false; nut.textContent = 'Xem thư';
    });
  }

  function veTienTrinh(d) {
    var n = $('tra-ket-qua');
    n.innerHTML = '';
    var the = el('div', 'the');
    the.appendChild(el('h2', '', 'Thư ' + d.ma_thu));
    the.appendChild(el('p', 'dem-chu', 'Em gửi lúc ' + ngayViet(d.luc_gui))).style.textAlign = 'left';
    var ul = el('ul', 'moc');
    [['da_den_noi', 'Thư của em đã đến nơi', 'Thư đang nằm trong hàng đợi của thầy cô.'],
     ['da_duoc_doc', 'Đã có thầy cô đọc thư', d.nguoi_xu_ly ? d.nguoi_xu_ly + ' đang đọc thư của em.' : ''],
     ['dang_viet_hoi_am', 'Đang viết hồi âm', 'Thầy cô đang soạn thư trả lời em.'],
     ['co_hoi_am', 'Có hồi âm rồi', 'Em đọc ở dưới nhé.']
    ].forEach(function (m) {
      var li = el('li', d.moc[m[0]] ? 'xong' : '');
      var h = el('div');
      h.appendChild(el('div', 'nhan', m[1]));
      if (d.moc[m[0]] && m[2]) h.appendChild(el('div', 'phu', m[2]));
      li.appendChild(h);
      ul.appendChild(li);
    });
    the.appendChild(ul);
    n.appendChild(the);

    /* Lá hồi âm trình bày như thư tay trên giấy kem, kèm bút danh và hình
       hoa súng — không phải tên thật và không phải ảnh người thật. */
    (d.hoi_am || []).forEach(function (h) {
      var dau = el('div', 'but-danh');
      var hinh = document.createElement('div');
      hinh.innerHTML = '<svg class="nv" width="46" height="46" role="img"' +
        ' aria-label="Hoa Súng, bút danh của thầy cô Ban tư vấn"><use href="#nv-sung"/></svg>';
      dau.appendChild(hinh.firstChild);
      var ten = el('div');
      ten.appendChild(el('b', '', h.but_danh));
      ten.appendChild(el('span', '', 'Ban tư vấn · bút danh, không phải tên thật'));
      dau.appendChild(ten);
      n.appendChild(dau);

      var t = el('div', 'thu-tay');
      t.appendChild(el('div', '', h.noi_dung));
      t.appendChild(el('div', 'ky', '— ' + h.but_danh + ', ' + ngayViet(h.luc)));
      n.appendChild(t);
    });
    if (!(d.hoi_am || []).length) {
      n.appendChild(el('p', 'de', 'Chưa có hồi âm. Thư có thể chưa được đọc ngay trong đêm, nhưng chắc chắn sẽ được thầy cô lắng nghe.'));
    }
  }

  function ngayViet(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var hai = function (n) { return (n < 10 ? '0' : '') + n; };
    return hai(d.getHours()) + ':' + hai(d.getMinutes()) + ' ngày ' + hai(d.getDate()) + '/' + hai(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  /* ───────── khởi động ─────────
     Gọi ping ngay lúc em mở trang để làm nóng máy chủ: lá thư của em đi vào
     đường ấm (~1,5 s) chứ không phải đường nguội (~4 s). */
  goi('ping', {}, 12000).catch(function () {});
  napNoiDung();
})();
