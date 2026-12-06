# Ma Sói – bản V3 (cập nhật)

## Có gì mới
- Sửa mic: tự nghe nhau ngay, có máy chủ chuyển tiếp dự phòng, có báo "Chạm để bật tiếng", có bảng kiểm tra ai đang nối được (Menu).
- Nút 😏 Cảm xúc: 16 biểu cảm bay lên từ ô của bạn.
- Tố cáo phải chọn loại bằng chứng + ghi lý do (≥ 6 chữ). Lý do hiện cho cả làng. Sau mỗi lượt bỏ phiếu có dòng "Ai bỏ cho ai".
- Vai mới: 👴 Già làng (sống sót lần cắn đầu), 🤡 Kẻ chán đời (bị treo cổ là thắng – chủ phòng bật trong "Luật ván").
- Âm thanh to hơn, có thanh chỉnh nhạc nền riêng (tối đa 200%).

## Mic vẫn lỗi khi 2 người khác mạng (4G ↔ Wi-Fi)?
Đăng ký miễn phí tại metered.ca → Dashboard → TURN Server → lấy username + credential, rồi sửa file public/firebase-config.js:
window.ICE_SERVERS = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: ['turn:standard.relay.metered.ca:80','turn:standard.relay.metered.ca:443','turns:standard.relay.metered.ca:443?transport=tcp'], username: 'USERNAME_CỦA_BẠN', credential: 'CREDENTIAL_CỦA_BẠN' }
];
